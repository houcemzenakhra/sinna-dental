"use server";

import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema as s } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { run, UserError } from "@/lib/action";
import { queueTomorrowReminders } from "@/lib/reminders";
import { sendSms } from "@/lib/sms";

export async function generateReminders() {
  return run(async () => {
    const u = await requirePermission("agenda.write");
    const r = await queueTomorrowReminders(u.clinicId);
    await audit({ clinicId: u.clinicId, userId: u.id, action: "reminders.generate", details: `${r.created} créés, ${r.sent} envoyés` });
    revalidatePath("/app/reminders");
    return { ok: true, message: r.created ? `${r.created} rappels préparés${r.auto ? ` · ${r.sent} SMS envoyés` : ""}` : "Aucun nouveau rappel : tout est déjà prêt pour demain." };
  });
}

/** WhatsApp is sent by the assistant from her own phone; this records that she did it. */
export async function markReminderSent(id: string) {
  return run(async () => {
    const u = await requirePermission("agenda.write");
    z.string().uuid().parse(id);
    await db.update(s.reminders).set({ status: "sent", sentAt: new Date(), error: null })
      .where(and(eq(s.reminders.id, id), eq(s.reminders.clinicId, u.clinicId)));
    revalidatePath("/app/reminders");
    return { ok: true, message: "Marqué comme envoyé" };
  });
}

export async function retryReminder(id: string) {
  return run(async () => {
    const u = await requirePermission("agenda.write");
    z.string().uuid().parse(id);
    const [r] = await db.select().from(s.reminders).where(and(eq(s.reminders.id, id), eq(s.reminders.clinicId, u.clinicId)));
    if (!r?.phone) throw new UserError("Rappel introuvable");
    const res = await sendSms(r.phone, r.message);
    await db.update(s.reminders).set(res.sent ? { status: "sent", sentAt: new Date(), error: null, channel: "sms" } : { status: "failed", error: res.error })
      .where(eq(s.reminders.id, r.id));
    revalidatePath("/app/reminders");
    if (!res.sent) throw new UserError(res.error ?? "Échec de l'envoi");
    return { ok: true, message: "SMS envoyé" };
  });
}

/** Logs a recall message sent through WhatsApp for a patient overdue for a check-up. */
export async function logRecall(patientId: string, phone: string, message: string) {
  return run(async () => {
    const u = await requirePermission("agenda.write");
    z.string().uuid().parse(patientId);
    const [p] = await db.select({ id: s.patients.id }).from(s.patients).where(and(eq(s.patients.id, patientId), eq(s.patients.clinicId, u.clinicId)));
    if (!p) throw new UserError("Patient introuvable");
    await db.insert(s.reminders).values({ clinicId: u.clinicId, patientId, kind: "recall", channel: "whatsapp", phone: phone.slice(0, 20), message: message.slice(0, 480), status: "sent", sentAt: new Date() });
    revalidatePath("/app/reminders");
    return { ok: true, message: "Relance enregistrée" };
  });
}

const tplSchema = z.object({
  enabled: z.boolean(),
  fr: z.string().max(400).transform((v) => v.trim() || null),
  ar: z.string().max(400).transform((v) => v.trim() || null),
});

export async function saveReminderSettings(input: z.input<typeof tplSchema>) {
  return run(async () => {
    const u = await requirePermission("settings.manage");
    const d = tplSchema.parse(input);
    await db.update(s.clinics).set({ remindersEnabled: d.enabled, reminderTemplateFr: d.fr, reminderTemplateAr: d.ar }).where(eq(s.clinics.id, u.clinicId));
    await audit({ clinicId: u.clinicId, userId: u.id, action: "reminders.settings" });
    revalidatePath("/app/reminders");
    return { ok: true, message: "Réglages des rappels enregistrés" };
  });
}
