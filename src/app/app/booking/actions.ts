"use server";

import { z } from "zod";
import { and, eq, gt, inArray, lt, ne, notInArray, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema as s } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { run, UserError } from "@/lib/action";
import { fromAlgLocal } from "@/lib/utils";
import { normalizeMobile, slugify } from "@/lib/booking";

async function getRequest(clinicId: string, id: string) {
  z.string().uuid().parse(id);
  const [r] = await db.select().from(s.bookingRequests).where(and(eq(s.bookingRequests.id, id), eq(s.bookingRequests.clinicId, clinicId)));
  if (!r) throw new UserError("Demande introuvable");
  return r;
}

/** Reuses the patient file when the phone number is already known, otherwise opens a new one. */
async function patientFor(clinicId: string, r: { firstName: string; lastName: string; phone: string }) {
  const [known] = await db.select({ id: s.patients.id }).from(s.patients)
    .where(and(eq(s.patients.clinicId, clinicId), eq(s.patients.phone, r.phone), eq(s.patients.archived, false))).limit(1);
  if (known) return { id: known.id, created: false };
  const [{ next }] = await db.select({ next: sql<number>`COALESCE(MAX(${s.patients.fileNo}), 1000) + 1` }).from(s.patients).where(eq(s.patients.clinicId, clinicId));
  const [p] = await db.insert(s.patients).values({ clinicId, fileNo: next, firstName: r.firstName, lastName: r.lastName, phone: r.phone, notes: "Créé depuis la prise de RDV en ligne" })
    .returning({ id: s.patients.id });
  return { id: p.id, created: true };
}

/** First practitioner and chair free over [start, end): the assistant can still move it in the agenda. */
async function pickSlot(clinicId: string, start: Date, end: Date, preferred?: string) {
  const busy = await db.select({ dentistId: s.appointments.dentistId, chair: s.appointments.chair }).from(s.appointments).where(and(
    eq(s.appointments.clinicId, clinicId), notInArray(s.appointments.status, ["cancelled", "no_show"]),
    lt(s.appointments.startsAt, end), gt(s.appointments.endsAt, start)));
  const dentists = await db.select({ id: s.users.id }).from(s.users)
    .where(and(eq(s.users.clinicId, clinicId), eq(s.users.active, true), inArray(s.users.role, ["owner", "dentist"])));
  const order = preferred ? [...dentists].sort((a) => (a.id === preferred ? -1 : 1)) : dentists;
  const dentist = order.find((d) => !busy.some((b) => b.dentistId === d.id));
  if (!dentist) throw new UserError("Aucun praticien n'est libre sur ce créneau. Proposez une autre heure.");
  let chair = 1;
  while (busy.some((b) => b.chair === chair) && chair < 10) chair++;
  return { dentistId: dentist.id, chair };
}

const confirmSchema = z.object({
  id: z.string().uuid(),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide"),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Heure invalide"),
  duration: z.coerce.number().int().min(10).max(240).default(30),
  dentistId: z.string().uuid().optional().or(z.literal("")),
  type: z.string().trim().min(2).max(60).default("Consultation"),
});

export async function scheduleRequest(input: z.input<typeof confirmSchema>) {
  return run(async () => {
    const u = await requirePermission("booking.manage");
    await requirePermission("agenda.write");
    const d = confirmSchema.parse(input);
    const r = await getRequest(u.clinicId, d.id);
    if (r.status === "booked") throw new UserError("Cette demande a déjà un rendez-vous.");
    const start = fromAlgLocal(d.date, d.time);
    const end = new Date(start.getTime() + d.duration * 60000);
    const slot = await pickSlot(u.clinicId, start, end, d.dentistId || undefined);
    const patient = await patientFor(u.clinicId, r);
    const [a] = await db.insert(s.appointments).values({
      clinicId: u.clinicId, patientId: patient.id, dentistId: slot.dentistId, chair: slot.chair, startsAt: start, endsAt: end,
      type: d.type, status: "confirmed", notes: [r.reason, r.kind === "waitlist" ? "Depuis la liste d'attente" : "RDV en ligne"].filter(Boolean).join(" · "),
    }).returning({ id: s.appointments.id });
    await db.update(s.bookingRequests).set({ status: "booked", patientId: patient.id, appointmentId: a.id, handledBy: u.id, handledAt: new Date() })
      .where(eq(s.bookingRequests.id, r.id));
    await audit({ clinicId: u.clinicId, userId: u.id, action: "booking.schedule", entity: "patient", entityId: patient.id, details: `${d.date} ${d.time}${patient.created ? " · nouveau dossier" : ""}` });
    revalidatePath("/app/booking");
    return { ok: true, id: patient.id, message: patient.created ? "Rendez-vous confirmé · dossier patient créé" : "Rendez-vous confirmé dans le dossier existant" };
  });
}

export async function setRequestStatus(id: string, status: "declined" | "contacted" | "new") {
  return run(async () => {
    const u = await requirePermission("booking.manage");
    z.enum(["declined", "contacted", "new"]).parse(status);
    const r = await getRequest(u.clinicId, id);
    await db.update(s.bookingRequests).set({ status, handledBy: u.id, handledAt: new Date() }).where(eq(s.bookingRequests.id, r.id));
    await audit({ clinicId: u.clinicId, userId: u.id, action: `booking.${status}`, details: `${r.lastName} ${r.firstName}` });
    revalidatePath("/app/booking");
    return { ok: true, message: status === "declined" ? "Demande refusée" : status === "contacted" ? "Marqué comme contacté" : "Remis en attente" };
  });
}

const waitSchema = z.object({
  firstName: z.string().trim().min(2, "Prénom requis").max(40),
  lastName: z.string().trim().min(2, "Nom requis").max(40),
  phone: z.string().trim().max(20),
  reason: z.string().trim().max(200).optional().default(""),
  flexibility: z.string().trim().max(80).optional().default(""),
});

export async function addToWaitlist(input: z.input<typeof waitSchema>) {
  return run(async () => {
    const u = await requirePermission("booking.manage");
    const d = waitSchema.parse(input);
    const phone = normalizeMobile(d.phone);
    if (!phone) throw new UserError("Numéro de mobile invalide");
    await db.insert(s.bookingRequests).values({ clinicId: u.clinicId, kind: "waitlist", source: "staff", firstName: d.firstName, lastName: d.lastName.toUpperCase(),
      phone, reason: d.reason || null, flexibility: d.flexibility || null, handledBy: u.id });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "waitlist.add", details: `${d.lastName} ${d.firstName}` });
    revalidatePath("/app/booking");
    return { ok: true, message: "Ajouté à la liste d'attente" };
  });
}

const settingsSchema = z.object({
  enabled: z.boolean(),
  slug: z.string().trim().min(2, "Adresse trop courte").max(40),
  slotMin: z.coerce.number().int().refine((n) => [15, 20, 30, 45, 60].includes(n), "Durée invalide"),
  message: z.string().trim().max(240).optional().default(""),
});

export async function saveBookingSettings(input: z.input<typeof settingsSchema>) {
  return run(async () => {
    const u = await requirePermission("settings.manage");
    const d = settingsSchema.parse(input);
    const slug = slugify(d.slug);
    if (slug.length < 2) throw new UserError("Adresse invalide : lettres, chiffres et tirets uniquement");
    if (["app", "api", "admin", "login", "signup", "book", "intake"].includes(slug)) throw new UserError("Cette adresse est réservée");
    const [taken] = await db.select({ id: s.clinics.id }).from(s.clinics).where(and(eq(s.clinics.bookingSlug, slug), ne(s.clinics.id, u.clinicId)));
    if (taken) throw new UserError("Cette adresse est déjà utilisée par un autre cabinet");
    await db.update(s.clinics).set({ bookingEnabled: d.enabled, bookingSlug: slug, bookingSlotMin: d.slotMin, bookingMessage: d.message || null })
      .where(eq(s.clinics.id, u.clinicId));
    await audit({ clinicId: u.clinicId, userId: u.id, action: "booking.settings", details: `${d.enabled ? "activée" : "désactivée"} · /book/${slug}` });
    revalidatePath("/app/booking");
    return { ok: true, message: d.enabled ? `Page publique active : /book/${slug}` : "Prise de RDV en ligne désactivée" };
  });
}
