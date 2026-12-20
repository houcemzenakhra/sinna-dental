/** Pure helpers for the WhatsApp assistant: intent detection, urgency, language, JSON parsing. Unit-tested. */

export type Intent = "confirm" | "cancel" | "book" | "info" | "price" | "human" | "greeting" | "other";
export type AssistantAction =
  | { type: "book"; date: string; time: string; firstName: string; lastName: string; reason?: string }
  | { type: "waitlist"; firstName: string; lastName: string; reason?: string; flexibility?: string }
  | { type: "confirm" }
  | { type: "cancel" }
  | { type: "handoff"; reason?: string };

const norm = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[!?.,;:]/g, " ").replace(/\s+/g, " ").trim();

/** Words that must reach a human quickly (pain, swelling, bleeding, trauma). */
export function isUrgent(text: string) {
  const t = norm(text);
  return /\b(urgence|urgent|douleur|mal (a|aux) (la )?dent|j ai mal|gonfle|gonflement|abces|saigne|saignement|fievre|accident|cassee?|tombee?)\b/.test(t)
    || /(ألم|وجع|انتفاخ|نزيف|مستعجل|حالة طارئة|طوارئ)/.test(text)
    || /\b(rani nwja3|nwja3|yewja3|sbitar)\b/.test(t);
}

export function detectLang(text: string): "fr" | "ar" {
  return /[؀-ۿ]/.test(text) ? "ar" : "fr";
}

/** Fallback intent detection when no AI is configured (French, Arabic and common darija). */
export function detectIntent(text: string): Intent {
  const t = norm(text);
  if (/^(oui|ok|d accord|daccord|je confirme|confirme|c est bon|wah|ih|iyeh|نعم|اكيد|أكيد|موافق)\b/.test(t) || /^(نعم|أكيد|اكيد|موافق)/.test(text.trim())) return "confirm";
  if (/^(non|annuler|annule|je ne peux pas|pas possible|ma nqderch)\b/.test(t) || /^(لا|ما نقدرش|إلغاء|الغاء)/.test(text.trim())) return "cancel";
  if (/\b(humain|personne|secretaire|assistante|parler|appeler|appelez)\b/.test(t) || /(كلموني|اتصلوا)/.test(text)) return "human";
  if (/\b(prix|tarif|combien|cout|coute|devis|chhal|ch7al)\b/.test(t) || /(سعر|بكم|شحال|ثمن)/.test(text)) return "price";
  if (/\b(rdv|rendez|rendez-vous|disponible|dispo|creneau|reserver|prendre|liste d attente)\b/.test(t) || /(موعد|حجز|نحجز)/.test(text)) return "book";
  if (/\b(adresses?|ou etes|etes ou|horaires?|heures? d ouverture|ouverts?|fermes?|parking|localisation)\b/.test(t) || /(العنوان|وين|اوقات|أوقات|مفتوح)/.test(text)) return "info";
  if (/^(bonjour|bonsoir|salam|salut|slm|cc|hello|مرحبا|السلام)/.test(t) || /^(مرحبا|السلام)/.test(text.trim())) return "greeting";
  return "other";
}

/** Takes the assistant's JSON ({reply, action}) out of a model reply and validates the action. */
export function parseAssistant(raw: string): { reply: string; action: AssistantAction | null } | null {
  const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/);
  const body = fenced ? fenced[1] : raw;
  const a = body.indexOf("{"), b = body.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  let j: any;
  try { j = JSON.parse(body.slice(a, b + 1)); } catch { return null; }
  if (typeof j?.reply !== "string" || !j.reply.trim()) return null;
  const act = j.action;
  let action: AssistantAction | null = null;
  if (act && typeof act === "object") {
    const name = (v: unknown) => typeof v === "string" && v.trim().length >= 2 && v.trim().length <= 40;
    if (act.type === "book" && /^\d{4}-\d{2}-\d{2}$/.test(act.date) && /^\d{2}:\d{2}$/.test(act.time) && name(act.firstName) && name(act.lastName))
      action = { type: "book", date: act.date, time: act.time, firstName: act.firstName.trim(), lastName: act.lastName.trim(), reason: typeof act.reason === "string" ? act.reason.slice(0, 200) : undefined };
    else if (act.type === "waitlist" && name(act.firstName) && name(act.lastName))
      action = { type: "waitlist", firstName: act.firstName.trim(), lastName: act.lastName.trim(), reason: typeof act.reason === "string" ? act.reason.slice(0, 200) : undefined, flexibility: typeof act.flexibility === "string" ? act.flexibility.slice(0, 80) : undefined };
    else if (act.type === "confirm" || act.type === "cancel") action = { type: act.type };
    else if (act.type === "handoff") action = { type: "handoff", reason: typeof act.reason === "string" ? act.reason.slice(0, 120) : undefined };
  }
  return { reply: j.reply.trim().slice(0, 1500), action };
}
