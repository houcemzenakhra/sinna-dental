import "server-only";
import { and, asc, desc, eq, gte, inArray } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { audit } from "@/lib/audit";
import { aiAvailable, chat, redact } from "@/lib/ai";
import { clinicFreeSlots, slotAvailable } from "@/lib/booking-db";
import { fromAlgLocal } from "@/lib/utils";
import { reminderDate, reminderTime } from "@/lib/reminder-text";
import { detectIntent, detectLang, isUrgent, parseAssistant, type AssistantAction } from "@/lib/assistant-rules";
import { sendWhatsAppText } from "@/lib/whatsapp";

/** 213550123456 → 0550123456 (how patient files store numbers). */
const localPhone = (intl: string) => (intl.startsWith("213") ? "0" + intl.slice(3) : intl);

type Ctx = Awaited<ReturnType<typeof loadContext>>;

async function loadContext(clinicId: string, conversationId: string) {
  const [clinic] = await db.select().from(s.clinics).where(eq(s.clinics.id, clinicId));
  const [conv] = await db.select().from(s.waConversations).where(eq(s.waConversations.id, conversationId));
  const history = (await db.select({ author: s.waMessages.author, body: s.waMessages.body }).from(s.waMessages)
    .where(eq(s.waMessages.conversationId, conversationId)).orderBy(desc(s.waMessages.createdAt)).limit(12)).reverse();
  const phone = localPhone(conv.phone);
  const [patient] = await db.select({ id: s.patients.id, firstName: s.patients.firstName, lastName: s.patients.lastName }).from(s.patients)
    .where(and(eq(s.patients.clinicId, clinicId), eq(s.patients.phone, phone), eq(s.patients.archived, false))).limit(1);
  const next = patient ? (await db.select({ id: s.appointments.id, startsAt: s.appointments.startsAt, status: s.appointments.status, type: s.appointments.type })
    .from(s.appointments).where(and(eq(s.appointments.patientId, patient.id), gte(s.appointments.startsAt, new Date()), inArray(s.appointments.status, ["booked", "confirmed"])))
    .orderBy(asc(s.appointments.startsAt)).limit(1))[0] : undefined;
  const slots = await clinicFreeSlots(clinicId, 8);
  const acts = await db.select({ name: s.acts.name, price: s.acts.price }).from(s.acts).where(and(eq(s.acts.clinicId, clinicId), eq(s.acts.active, true))).orderBy(asc(s.acts.price)).limit(30);
  return { clinic, conv, history, phone, patient, next, slots, acts };
}

function slotSummary(ctx: Ctx, perDay = 4, days = 5) {
  return ctx.slots.days.filter((d) => d.slots.length).slice(0, days).map((d) => `${d.label} (${d.date}) : ${d.slots.slice(0, perDay).join(", ")}`).join("\n");
}

function systemPrompt(ctx: Ctx) {
  const c = ctx.clinic;
  return `Tu es l'assistant WhatsApp de ${c.name}, cabinet dentaire en Algérie (${[c.address, c.city].filter(Boolean).join(", ")}, tél. ${c.phone ?? "non communiqué"}).
Horaires : ${c.workStart}–${c.workEnd}, du samedi au jeudi, fermé le vendredi.
Réponds dans la langue du patient (français, arabe ou darija en lettres latines), en 1 à 4 phrases courtes, chaleureuses et professionnelles. Pas de markdown.
Tu peux : donner les informations pratiques, proposer des créneaux libres (uniquement ceux listés), enregistrer une demande de rendez-vous, inscrire sur la liste d'attente, confirmer ou annuler le prochain rendez-vous du patient.
Tu ne donnes JAMAIS d'avis médical, de diagnostic ni de prix précis d'un traitement (les prix dépendent de l'examen) : pour cela, ou en cas de douleur forte, gonflement, saignement ou traumatisme, passe la main à l'équipe (handoff) et donne le numéro du cabinet.
Pour enregistrer un rendez-vous il faut le prénom, le nom et un créneau listé ; demande ce qui manque. Une demande de rendez-vous est confirmée ensuite par le cabinet : dis-le.
${c.assistantInstructions ? `Informations du cabinet à utiliser : ${c.assistantInstructions}\n` : ""}Créneaux libres :
${slotSummary(ctx) || "aucun créneau libre dans les prochains jours (propose la liste d'attente)"}
${ctx.patient ? `Patient connu : ${ctx.patient.firstName} ${ctx.patient.lastName}.` : "Numéro inconnu du cabinet (nouveau patient possible)."}
${ctx.next ? `Prochain rendez-vous : ${reminderDate(ctx.next.startsAt, "fr")} à ${reminderTime(ctx.next.startsAt)} (${ctx.next.type}), statut ${ctx.next.status}.` : "Aucun rendez-vous à venir."}
Réponds UNIQUEMENT par un objet JSON : {"reply":"…","action":null}
action possible : {"type":"book","date":"YYYY-MM-DD","time":"HH:MM","firstName":"…","lastName":"…","reason":"…"} | {"type":"waitlist","firstName":"…","lastName":"…","reason":"…","flexibility":"…"} | {"type":"confirm"} | {"type":"cancel"} | {"type":"handoff","reason":"…"}`;
}

const T = {
  fr: {
    hello: (n: string) => `Bonjour${n ? " " + n : ""} ! Ici l'assistant du cabinet. Je peux vous proposer un rendez-vous, confirmer ou annuler le vôtre, ou vous donner nos horaires.`,
    urgent: (tel: string) => `Je transmets tout de suite votre message à l'équipe. En cas de douleur forte ou de gonflement, appelez directement le cabinet${tel ? " au " + tel : ""}.`,
    human: "Je transmets votre message à l'équipe du cabinet, qui vous répond dès que possible.",
    price: "Les tarifs dépendent de l'examen clinique. Je transmets votre question à l'équipe, qui vous répond rapidement.",
    slots: (list: string, link: string) => `Voici nos prochains créneaux libres :\n${list}\nRépondez avec le jour, l'heure, votre prénom et votre nom${link ? `, ou réservez ici : ${link}` : ""}.`,
    none: "Nous n'avons plus de créneau libre ces prochains jours. Envoyez votre prénom et votre nom : je vous inscris sur la liste d'attente.",
    info: (c: Ctx["clinic"]) => `${c.name} : ${[c.address, c.city].filter(Boolean).join(", ")}. Ouvert du samedi au jeudi, ${c.workStart}–${c.workEnd}. Tél. ${c.phone ?? ""}.`,
    confirmed: (when: string) => `Merci, votre rendez-vous du ${when} est confirmé. À bientôt !`,
    cancelled: (when: string) => `C'est noté, votre rendez-vous du ${when} est annulé. Écrivez-nous quand vous souhaitez en reprendre un.`,
    noAppt: "Je ne trouve pas de rendez-vous à venir pour ce numéro. Souhaitez-vous en prendre un ?",
    booked: (when: string) => `Votre demande pour le ${when} est enregistrée. Le cabinet vous confirme le rendez-vous très vite.`,
    taken: "Ce créneau vient d'être pris. Pouvez-vous en choisir un autre ?",
    waitlisted: "Vous êtes inscrit(e) sur la liste d'attente. Nous vous écrivons dès qu'une place se libère.",
  },
  ar: {
    hello: (n: string) => `مرحبا${n ? " " + n : ""}! هنا مساعد العيادة. يمكنني حجز موعد، تأكيد أو إلغاء موعدك، أو إعطاؤك أوقات العمل.`,
    urgent: (tel: string) => `سأحوّل رسالتك فوراً إلى الفريق. في حالة ألم شديد أو انتفاخ، اتصل مباشرة بالعيادة${tel ? " على " + tel : ""}.`,
    human: "سأحوّل رسالتك إلى فريق العيادة، وسيردّون عليك في أقرب وقت.",
    price: "الأسعار تتعلق بالفحص السريري. سأحوّل سؤالك إلى الفريق ليجيبك قريباً.",
    slots: (list: string, link: string) => `هذه أقرب المواعيد المتاحة:\n${list}\nأرسل اليوم والساعة واسمك ولقبك${link ? `، أو احجز هنا: ${link}` : ""}.`,
    none: "لا توجد مواعيد متاحة في الأيام القادمة. أرسل اسمك ولقبك لتسجيلك في قائمة الانتظار.",
    info: (c: Ctx["clinic"]) => `${c.name}: ${[c.address, c.city].filter(Boolean).join("، ")}. مفتوح من السبت إلى الخميس، ${c.workStart}–${c.workEnd}. الهاتف ${c.phone ?? ""}.`,
    confirmed: (when: string) => `شكراً، تم تأكيد موعدك يوم ${when}. إلى اللقاء!`,
    cancelled: (when: string) => `تم إلغاء موعدك يوم ${when}. راسلنا متى أردت موعداً جديداً.`,
    noAppt: "لا أجد موعداً قادماً لهذا الرقم. هل تريد حجز موعد؟",
    booked: (when: string) => `تم تسجيل طلبك ليوم ${when}. ستؤكد العيادة موعدك قريباً.`,
    taken: "هذا الموعد حُجز للتو. هل يمكنك اختيار موعد آخر؟",
    waitlisted: "تم تسجيلك في قائمة الانتظار. سنراسلك فور توفر مكان.",
  },
};

/** Runs an action on the clinic's data and returns the text that replaces the model's reply when needed. */
async function execute(ctx: Ctx, action: AssistantAction, lang: "fr" | "ar"): Promise<{ text?: string; label: string; handoff?: boolean }> {
  const t = T[lang];
  const clinicId = ctx.clinic.id;
  if (action.type === "handoff") return { label: "handoff", handoff: true };
  if (action.type === "confirm" || action.type === "cancel") {
    if (!ctx.next) return { text: t.noAppt, label: `${action.type}:none` };
    const when = `${reminderDate(ctx.next.startsAt, lang)} ${reminderTime(ctx.next.startsAt)}`;
    await db.update(s.appointments).set({ status: action.type === "confirm" ? "confirmed" : "cancelled" }).where(eq(s.appointments.id, ctx.next.id));
    await audit({ clinicId, userId: null, action: `whatsapp.${action.type}`, entity: "patient", entityId: ctx.patient?.id });
    return { text: action.type === "confirm" ? t.confirmed(when) : t.cancelled(when), label: action.type };
  }
  if (action.type === "waitlist") {
    await db.insert(s.bookingRequests).values({ clinicId, kind: "waitlist", source: "whatsapp", firstName: action.firstName, lastName: action.lastName.toUpperCase(),
      phone: ctx.phone, reason: action.reason ?? null, flexibility: action.flexibility ?? null });
    return { text: t.waitlisted, label: "waitlist" };
  }
  const start = fromAlgLocal(action.date, action.time);
  const listed = ctx.slots.days.some((d) => d.date === action.date && d.slots.includes(action.time));
  if (!listed || !(await slotAvailable(clinicId, start, ctx.slots.slotMin))) return { text: t.taken, label: "book:taken" };
  await db.insert(s.bookingRequests).values({ clinicId, kind: "booking", source: "whatsapp", firstName: action.firstName, lastName: action.lastName.toUpperCase(),
    phone: ctx.phone, reason: action.reason ?? null, startsAt: start });
  return { text: t.booked(`${reminderDate(start, lang)} ${reminderTime(start)}`), label: "book" };
}

/** Rule-based replies used when AI is off or fails: still useful for confirm/cancel/slots/info. */
async function ruleReply(ctx: Ctx, text: string, lang: "fr" | "ar") {
  const t = T[lang];
  const intent = detectIntent(text);
  const link = ctx.clinic.bookingEnabled && ctx.clinic.bookingSlug && process.env.APP_URL ? `${process.env.APP_URL}/book/${ctx.clinic.bookingSlug}` : "";
  switch (intent) {
    case "confirm": case "cancel": { const r = await execute(ctx, { type: intent }, lang); return { reply: r.text!, label: r.label, handoff: false }; }
    case "book": { const list = slotSummary(ctx, 3, 3); return { reply: list ? t.slots(list, link) : t.none, label: "slots", handoff: false }; }
    case "info": return { reply: t.info(ctx.clinic), label: "info", handoff: false };
    case "price": return { reply: t.price, label: "handoff", handoff: true };
    case "human": return { reply: t.human, label: "handoff", handoff: true };
    case "greeting": return { reply: t.hello(ctx.patient?.firstName ?? ""), label: "greeting", handoff: false };
    default: return { reply: `${t.hello(ctx.patient?.firstName ?? "")}`, label: "menu", handoff: false };
  }
}

/** Handles one incoming message: stores the reply, runs actions, sends it on WhatsApp unless simulated. */
export async function handleIncoming(clinicId: string, conversationId: string, text: string, oidc?: string | null) {
  const ctx = await loadContext(clinicId, conversationId);
  const lang = detectLang(text);
  let reply: string, label: string, handoff = false;
  if (isUrgent(text)) {
    reply = T[lang].urgent(ctx.clinic.phone ?? ""); label = "urgent"; handoff = true;
  } else if (ctx.clinic.aiEnabled && aiAvailable(oidc)) {
    let parsed: ReturnType<typeof parseAssistant> = null;
    try {
      const transcript = ctx.history.map((m) => `${m.author === "patient" ? "Patient" : "Cabinet"} : ${m.body}`).join("\n");
      const raw = await chat({ system: systemPrompt(ctx), user: redact(transcript, []) || text, oidc, maxTokens: 500 });
      parsed = parseAssistant(raw);
      await audit({ clinicId, userId: null, action: "ai.whatsapp", details: parsed ? "ok" : "fallback" });
    } catch (e) { console.error("assistant ai", e); }
    if (parsed) {
      reply = parsed.reply; label = "ai";
      if (parsed.action) {
        const r = await execute(ctx, parsed.action, lang);
        if (r.text) reply = r.text;
        label = r.label; handoff = !!r.handoff;
      }
    } else ({ reply, label, handoff } = await ruleReply(ctx, text, lang));
  } else ({ reply, label, handoff } = await ruleReply(ctx, text, lang));

  let sendError: string | null = null, waId: string | undefined;
  if (!ctx.conv.simulated && ctx.clinic.waPhoneNumberId) {
    const r = await sendWhatsAppText(ctx.clinic.waPhoneNumberId, ctx.conv.phone, reply);
    sendError = r.error ?? null; waId = r.id;
  }
  await db.insert(s.waMessages).values({ clinicId, conversationId, direction: "out", author: "bot", body: reply, action: label, waMessageId: waId ?? null, sendError });
  await db.update(s.waConversations).set({ lastMessageAt: new Date(), ...(handoff ? { status: "human" } : {}), ...(ctx.patient ? { patientId: ctx.patient.id } : {}) })
    .where(eq(s.waConversations.id, conversationId));
  return { reply, label, handoff };
}

/** Stores an incoming message (deduplicated) and opens the conversation if needed. */
export async function recordIncoming(clinicId: string, phone: string, name: string | null, text: string, waMessageId: string | null, simulated = false) {
  const [conv] = await db.insert(s.waConversations).values({ clinicId, phone, name, simulated })
    .onConflictDoUpdate({ target: [s.waConversations.clinicId, s.waConversations.phone, s.waConversations.simulated],
      set: { lastMessageAt: new Date(), ...(name ? { name } : {}) } })
    .returning();
  const inserted = await db.insert(s.waMessages).values({ clinicId, conversationId: conv.id, direction: "in", author: "patient", body: text.slice(0, 4000), waMessageId })
    .onConflictDoNothing().returning({ id: s.waMessages.id });
  if (!inserted.length) return null; // duplicate delivery from Meta
  await db.update(s.waConversations).set({ unread: conv.unread + 1, ...(conv.status === "closed" ? { status: "bot" } : {}) }).where(eq(s.waConversations.id, conv.id));
  return { ...conv, status: conv.status === "closed" ? "bot" : conv.status };
}
