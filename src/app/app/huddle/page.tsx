import { requirePage } from "@/lib/auth/session";
import { can } from "@/lib/auth/rbac";
import { db, schema as s } from "@/lib/db";
import { eq } from "drizzle-orm";
import { caseAcceptance, overdueInstallments, pendingBookings, todaysPatients, unscheduledTreatment, yesterdayNumbers } from "@/lib/huddle";
import { risksFor } from "@/lib/noshow-db";
import { HuddleView } from "./huddle-view";

export const metadata = { title: "Briefing du jour" };

export default async function HuddlePage() {
  const u = await requirePage("agenda.read");
  const fin = can(u.role, "finance.read"), med = can(u.role, "medical.read"), clin = can(u.role, "clinical.read"), book = can(u.role, "booking.manage");
  const [[clinic], today, yesterday, acceptance, unscheduled, overdue, bookings] = await Promise.all([
    db.select({ name: s.clinics.name, phone: s.clinics.phone }).from(s.clinics).where(eq(s.clinics.id, u.clinicId)),
    todaysPatients(u.clinicId),
    fin ? yesterdayNumbers(u.clinicId) : null,
    clin ? caseAcceptance(u.clinicId) : null,
    clin ? unscheduledTreatment(u.clinicId) : null,
    fin ? overdueInstallments(u.clinicId) : [],
    book ? pendingBookings(u.clinicId) : null,
  ]);
  const risks = await risksFor(u.clinicId, today.map((r) => ({ id: r.appt_id, patientId: r.patient_id, startsAt: new Date(r.starts_at), createdAt: new Date(r.created_at),
    status: r.status, confirmRequestedAt: r.confirm_requested_at ? new Date(r.confirm_requested_at) : null })));
  return (
    <HuddleView
      userName={u.name.split(" ").slice(-1)[0]}
      clinic={clinic}
      today={today.map((r) => ({
        apptId: r.appt_id, startsAt: new Date(r.starts_at).toISOString(), type: r.type, status: r.status, dentist: r.dentist, color: r.color,
        patientId: r.patient_id, name: `${r.last_name} ${r.first_name}`, firstName: r.first_name, phone: r.phone,
        alerts: med ? [r.allergies && `Allergies : ${r.allergies}`, r.conditions, r.medications && `Traitement : ${r.medications}`].filter(Boolean) as string[] : [],
        due: fin ? Math.max(0, r.billed - r.paid) : null, overdue: fin ? r.overdue : null,
        pendingValue: clin ? r.pending_value : null, pendingCount: clin ? r.pending_count : null,
        risk: risks.get(r.appt_id) ?? null, intake: med ? r.intake : "hidden", lastVisit: r.last_visit ? new Date(r.last_visit).toISOString() : null,
      }))}
      yesterday={yesterday}
      acceptance={acceptance}
      unscheduled={unscheduled}
      overdue={overdue}
      bookings={bookings}
    />
  );
}
