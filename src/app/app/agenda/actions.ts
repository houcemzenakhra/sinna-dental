"use server";

import { z } from "zod";
import { and, eq, gt, lt, ne, or, ilike, sql, notInArray } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { run, UserError } from "@/lib/action";
import { assertPatient } from "@/lib/guards";
import { fromAlgLocal } from "@/lib/utils";
import { CONFIRM_TEMPLATES, reminderDate, reminderTime, renderTemplate } from "@/lib/reminder-text";

const apptSchema = z.object({
  patientId: z.string().uuid("Choisissez un patient"),
  dentistId: z.string().uuid("Choisissez un praticien"),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide"),
  time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Heure invalide"),
  duration: z.coerce.number().int().min(10).max(240),
  type: z.string().min(2).max(60),
  chair: z.coerce.number().int().min(1).max(10),
  notes: z.string().max(300).optional(),
});

async function assertNoConflict(clinicId: string, dentistId: string, chair: number, start: Date, end: Date, ignoreId?: string) {
  const clash = await db.select({ id: s.appointments.id }).from(s.appointments).where(and(
    eq(s.appointments.clinicId, clinicId),
    notInArray(s.appointments.status, ["cancelled", "no_show"]),
    lt(s.appointments.startsAt, end), gt(s.appointments.endsAt, start),
    or(eq(s.appointments.dentistId, dentistId), eq(s.appointments.chair, chair)),
    ignoreId ? ne(s.appointments.id, ignoreId) : sql`true`,
  )).limit(1);
  if (clash.length) throw new UserError("Ce créneau chevauche un autre rendez-vous (même praticien ou même fauteuil).");
}

async function assertDentist(clinicId: string, id: string) {
  const [d] = await db.select({ id: s.users.id }).from(s.users).where(and(eq(s.users.id, id), eq(s.users.clinicId, clinicId), eq(s.users.active, true)));
  if (!d) throw new UserError("Praticien introuvable");
}

export async function createAppointment(input: z.input<typeof apptSchema>) {
  return run(async () => {
    const u = await requirePermission("agenda.write");
    const d = apptSchema.parse(input);
    await assertPatient(u.clinicId, d.patientId);
    await assertDentist(u.clinicId, d.dentistId);
    const start = fromAlgLocal(d.date, d.time);
    const end = new Date(start.getTime() + d.duration * 60000);
    await assertNoConflict(u.clinicId, d.dentistId, d.chair, start, end);
    await db.insert(s.appointments).values({
      clinicId: u.clinicId, patientId: d.patientId, dentistId: d.dentistId, startsAt: start, endsAt: end, type: d.type, chair: d.chair, notes: d.notes || null,
    });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "appointment.create", entity: "patient", entityId: d.patientId, details: `${d.date} ${d.time}` });
    return { ok: true, message: "Rendez-vous planifié" };
  });
}

export async function moveAppointment(id: string, date: string, time: string) {
  return run(async () => {
    const u = await requirePermission("agenda.write");
    z.string().uuid().parse(id);
    const { date: dd, time: tt } = apptSchema.pick({ date: true, time: true }).parse({ date, time });
    const [a] = await db.select().from(s.appointments).where(and(eq(s.appointments.id, id), eq(s.appointments.clinicId, u.clinicId)));
    if (!a) throw new UserError("Rendez-vous introuvable");
    if (["done", "in_chair"].includes(a.status)) throw new UserError("Ce rendez-vous a déjà commencé.");
    const start = fromAlgLocal(dd, tt);
    const end = new Date(start.getTime() + (a.endsAt.getTime() - a.startsAt.getTime()));
    await assertNoConflict(u.clinicId, a.dentistId!, a.chair, start, end, a.id);
    await db.update(s.appointments).set({ startsAt: start, endsAt: end }).where(eq(s.appointments.id, id));
    await audit({ clinicId: u.clinicId, userId: u.id, action: "appointment.move", entity: "patient", entityId: a.patientId, details: `→ ${dd} ${tt}` });
    return { ok: true, message: "Rendez-vous déplacé" };
  });
}

const STATUSES = ["booked", "confirmed", "arrived", "in_chair", "done", "no_show", "cancelled"] as const;

export async function setAppointmentStatus(id: string, status: (typeof STATUSES)[number]) {
  return run(async () => {
    const u = await requirePermission("agenda.write");
    z.string().uuid().parse(id);
    z.enum(STATUSES).parse(status);
    const [a] = await db.update(s.appointments)
      .set({ status, ...(status === "arrived" ? { arrivedAt: new Date() } : {}) })
      .where(and(eq(s.appointments.id, id), eq(s.appointments.clinicId, u.clinicId))).returning();
    if (!a) throw new UserError("Rendez-vous introuvable");
    await audit({ clinicId: u.clinicId, userId: u.id, action: `appointment.${status}`, entity: "patient", entityId: a.patientId });
    const msg: Record<string, string> = { arrived: "Patient en salle d'attente", in_chair: "Patient au fauteuil", done: "Rendez-vous terminé", cancelled: "Rendez-vous annulé", no_show: "Marqué absent", confirmed: "Rendez-vous confirmé" };
    return { ok: true, message: msg[status] ?? "Statut mis à jour" };
  });
}

/** Patient lookup for the booking dialog. Returns only what the picker needs. */
export async function findPatients(q: string) {
  const u = await requirePermission("patients.read");
  const term = z.string().max(60).parse(q).trim().replace(/[%_\\]/g, "");
  if (term.length < 2) return [];
  const like = `%${term}%`;
  return db.select({ id: s.patients.id, firstName: s.patients.firstName, lastName: s.patients.lastName, phone: s.patients.phone, fileNo: s.patients.fileNo })
    .from(s.patients)
    .where(and(eq(s.patients.clinicId, u.clinicId), eq(s.patients.archived, false), or(
      ilike(s.patients.lastName, like), ilike(s.patients.firstName, like), ilike(s.patients.phone, like),
      sql`(${s.patients.firstName} || ' ' || ${s.patients.lastName}) ILIKE ${like}`,
    )))
    .limit(8);
}

/** Marks that the clinic asked the patient to confirm and returns the ready-to-send message. */
export async function requestConfirmation(id: string) {
  return run(async () => {
    const u = await requirePermission("agenda.write");
    z.string().uuid().parse(id);
    const [r] = await db.select({ a: s.appointments, p: s.patients, c: s.clinics }).from(s.appointments)
      .innerJoin(s.patients, eq(s.patients.id, s.appointments.patientId)).innerJoin(s.clinics, eq(s.clinics.id, s.appointments.clinicId))
      .where(and(eq(s.appointments.id, id), eq(s.appointments.clinicId, u.clinicId)));
    if (!r) throw new UserError("Rendez-vous introuvable");
    if (!r.p.phone) throw new UserError("Ce patient n'a pas de numéro de téléphone");
    await db.update(s.appointments).set({ confirmRequestedAt: new Date() }).where(eq(s.appointments.id, id));
    const lang = r.p.preferredLang === "ar" ? "ar" : "fr";
    const message = renderTemplate(CONFIRM_TEMPLATES[lang], { prenom: r.p.firstName, cabinet: r.c.name, date: reminderDate(r.a.startsAt, lang), heure: reminderTime(r.a.startsAt) });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "appointment.confirm_request", entity: "patient", entityId: r.p.id });
    return { ok: true, message: "Demande de confirmation prête à envoyer", data: { phone: r.p.phone, text: message } };
  });
}
