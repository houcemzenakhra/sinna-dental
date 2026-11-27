import { and, desc, eq, gte, lt } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { can } from "@/lib/auth/rbac";
import { db, schema as s } from "@/lib/db";
import { algDayStart } from "@/lib/utils";
import { recallCandidates } from "@/lib/reminders";
import { smsConfigured } from "@/lib/sms";
import { DEFAULT_TEMPLATES, RECALL_TEMPLATES, renderTemplate } from "@/lib/reminder-text";
import { RemindersView } from "./reminders-view";

export const metadata = { title: "Rappels & SMS" };

export default async function RemindersPage() {
  const u = await requirePage("agenda.write");
  const tomorrow = new Date(algDayStart().getTime() + 86400_000);
  const [[clinic], upcoming, recent, recalls] = await Promise.all([
    db.select().from(s.clinics).where(eq(s.clinics.id, u.clinicId)),
    db.select({ id: s.reminders.id, status: s.reminders.status, channel: s.reminders.channel, phone: s.reminders.phone, message: s.reminders.message,
      error: s.reminders.error, startsAt: s.appointments.startsAt, firstName: s.patients.firstName, lastName: s.patients.lastName, patientId: s.patients.id })
      .from(s.reminders).innerJoin(s.appointments, eq(s.appointments.id, s.reminders.appointmentId)).innerJoin(s.patients, eq(s.patients.id, s.reminders.patientId))
      .where(and(eq(s.reminders.clinicId, u.clinicId), gte(s.appointments.startsAt, tomorrow), lt(s.appointments.startsAt, new Date(tomorrow.getTime() + 86400_000))))
      .orderBy(s.appointments.startsAt),
    db.select({ id: s.reminders.id, kind: s.reminders.kind, status: s.reminders.status, channel: s.reminders.channel, sentAt: s.reminders.sentAt, createdAt: s.reminders.createdAt,
      firstName: s.patients.firstName, lastName: s.patients.lastName })
      .from(s.reminders).innerJoin(s.patients, eq(s.patients.id, s.reminders.patientId))
      .where(eq(s.reminders.clinicId, u.clinicId)).orderBy(desc(s.reminders.createdAt)).limit(30),
    recallCandidates(u.clinicId),
  ]);
  return (
    <RemindersView
      sms={smsConfigured()}
      canSettings={can(u.role, "settings.manage")}
      settings={{ enabled: clinic.remindersEnabled, fr: clinic.reminderTemplateFr ?? "", ar: clinic.reminderTemplateAr ?? "" }}
      defaults={DEFAULT_TEMPLATES}
      upcoming={upcoming.map((r) => ({ ...r, startsAt: r.startsAt.toISOString() }))}
      recent={recent.map((r) => ({ ...r, sentAt: r.sentAt?.toISOString() ?? null, createdAt: r.createdAt.toISOString() }))}
      recalls={recalls.map((r) => ({
        id: r.id, name: `${r.first_name} ${r.last_name}`, phone: r.phone!, lastVisit: new Date(r.last_visit).toISOString(),
        message: renderTemplate(RECALL_TEMPLATES[r.preferred_lang === "ar" ? "ar" : "fr"], { prenom: r.first_name, cabinet: clinic.name, tel: clinic.phone ?? "" }),
      }))}
    />
  );
}
