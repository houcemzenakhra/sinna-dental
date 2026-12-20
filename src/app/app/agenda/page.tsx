import { and, asc, eq, gte, lt } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { can } from "@/lib/auth/rbac";
import { db, schema as s } from "@/lib/db";
import { clinicDentists } from "@/lib/queries";
import { algDateStr, algDayStart } from "@/lib/utils";
import { risksFor } from "@/lib/noshow-db";
import { AgendaView } from "./agenda-view";

export const metadata = { title: "Agenda" };

/** Week starts on Saturday (Algerian working week: Saturday → Thursday). */
function weekStart(dateStr?: string) {
  const base = dateStr && /^\d{4}-\d{2}-\d{2}$/.test(dateStr) ? new Date(`${dateStr}T12:00:00+01:00`) : new Date();
  const day0 = algDayStart(base);
  const dow = new Date(day0.getTime() + 3600_000).getUTCDay(); // 0 = Sunday … 6 = Saturday
  const back = (dow + 1) % 7;
  return new Date(day0.getTime() - back * 86400000);
}

export default async function AgendaPage({ searchParams }: { searchParams: Promise<{ d?: string; new?: string }> }) {
  const u = await requirePage("agenda.read");
  const sp = await searchParams;
  const start = weekStart(sp.d);
  const end = new Date(start.getTime() + 7 * 86400000);
  const [appts, dentists, [clinic]] = await Promise.all([
    db.select({
      id: s.appointments.id, startsAt: s.appointments.startsAt, endsAt: s.appointments.endsAt, type: s.appointments.type,
      status: s.appointments.status, chair: s.appointments.chair, notes: s.appointments.notes, dentistId: s.appointments.dentistId,
      patientId: s.patients.id, createdAt: s.appointments.createdAt, confirmRequestedAt: s.appointments.confirmRequestedAt, first: s.patients.firstName, last: s.patients.lastName, phone: s.patients.phone,
    }).from(s.appointments)
      .innerJoin(s.patients, eq(s.patients.id, s.appointments.patientId))
      .where(and(eq(s.appointments.clinicId, u.clinicId), gte(s.appointments.startsAt, start), lt(s.appointments.startsAt, end)))
      .orderBy(asc(s.appointments.startsAt)),
    clinicDentists(u.clinicId),
    db.select({ workStart: s.clinics.workStart, workEnd: s.clinics.workEnd }).from(s.clinics).where(eq(s.clinics.id, u.clinicId)),
  ]);
  const risks = await risksFor(u.clinicId, appts.filter((a) => a.endsAt > new Date()));
  return (
    <AgendaView
      weekStart={algDateStr(start)}
      today={algDateStr(new Date())}
      appts={appts.map(({ createdAt, confirmRequestedAt, ...a }) => ({ ...a, startsAt: a.startsAt.toISOString(), endsAt: a.endsAt.toISOString(), risk: risks.get(a.id) ?? null }))}
      dentists={dentists}
      canWrite={can(u.role, "agenda.write")}
      openNew={sp.new === "1"}
      workStart={clinic?.workStart ?? "08:00"}
      workEnd={clinic?.workEnd ?? "18:00"}
    />
  );
}
