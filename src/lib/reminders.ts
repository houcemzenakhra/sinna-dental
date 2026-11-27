import "server-only";
import { and, eq, gte, inArray, lt, sql } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { algDayStart } from "@/lib/utils";
import { DEFAULT_TEMPLATES, isMobile, reminderDate, reminderTime, renderTemplate, type Lang } from "./reminder-text";
import { sendSms, smsConfigured } from "./sms";

/**
 * Creates tomorrow's appointment reminders for one clinic (or all clinics from the cron job).
 * Idempotent: the (appointment, kind) unique index means a second run never sends twice.
 */
export async function queueTomorrowReminders(clinicId?: string) {
  const start = new Date(algDayStart().getTime() + 86400_000);
  const end = new Date(start.getTime() + 86400_000);
  const clinics = await db.select().from(s.clinics)
    .where(clinicId ? eq(s.clinics.id, clinicId) : eq(s.clinics.remindersEnabled, true));
  const auto = smsConfigured();
  let created = 0, sent = 0, failed = 0;

  for (const c of clinics) {
    if (!c.remindersEnabled) continue;
    const appts = await db.select({
      id: s.appointments.id, startsAt: s.appointments.startsAt, patientId: s.patients.id,
      firstName: s.patients.firstName, lastName: s.patients.lastName, phone: s.patients.phone, lang: s.patients.preferredLang,
    }).from(s.appointments).innerJoin(s.patients, eq(s.patients.id, s.appointments.patientId))
      .where(and(eq(s.appointments.clinicId, c.id), gte(s.appointments.startsAt, start), lt(s.appointments.startsAt, end),
        inArray(s.appointments.status, ["booked", "confirmed"])));

    for (const a of appts) {
      if (!isMobile(a.phone)) continue;
      const lang: Lang = a.lang === "ar" ? "ar" : "fr";
      const tpl = (lang === "ar" ? c.reminderTemplateAr : c.reminderTemplateFr) || DEFAULT_TEMPLATES[lang];
      const message = renderTemplate(tpl, {
        prenom: a.firstName, nom: a.lastName, cabinet: c.name, date: reminderDate(a.startsAt, lang), heure: reminderTime(a.startsAt), tel: c.phone ?? "",
      });
      const [row] = await db.insert(s.reminders).values({
        clinicId: c.id, appointmentId: a.id, patientId: a.patientId, kind: "appointment",
        channel: auto ? "sms" : "whatsapp", phone: a.phone, message, status: auto ? "pending" : "manual",
      }).onConflictDoNothing().returning({ id: s.reminders.id });
      if (!row) continue;
      created++;
      if (auto) {
        const r = await sendSms(a.phone!, message);
        await db.update(s.reminders).set(r.sent ? { status: "sent", sentAt: new Date() } : { status: "failed", error: r.error })
          .where(eq(s.reminders.id, row.id));
        if (r.sent) sent++; else failed++;
      }
    }
  }
  return { created, sent, failed, auto };
}

/** Patients whose last completed visit is more than `months` ago and who have nothing booked. */
export async function recallCandidates(clinicId: string, months = 6, limit = 100) {
  const rows = await db.execute<{ id: string; first_name: string; last_name: string; phone: string | null; preferred_lang: string; last_visit: string }>(sql`
    SELECT p.id, p.first_name, p.last_name, p.phone, p.preferred_lang, max(a.starts_at) AS last_visit
    FROM ${s.patients} p
    JOIN ${s.appointments} a ON a.patient_id = p.id AND a.status = 'done'
    WHERE p.clinic_id = ${clinicId} AND p.archived = false AND p.phone IS NOT NULL
      AND NOT EXISTS (SELECT 1 FROM ${s.appointments} f WHERE f.patient_id = p.id AND f.starts_at > now() AND f.status IN ('booked','confirmed'))
    GROUP BY p.id
    HAVING max(a.starts_at) < now() - make_interval(months => ${months})
    ORDER BY max(a.starts_at) ASC
    LIMIT ${limit}`);
  return rows.rows;
}
