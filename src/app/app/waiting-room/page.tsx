import { and, asc, eq, gte, lt } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { can } from "@/lib/auth/rbac";
import { db, schema as s } from "@/lib/db";
import { algDayStart } from "@/lib/utils";
import { Board } from "./board";

export const metadata = { title: "Salle d'attente" };

export default async function WaitingRoom() {
  const u = await requirePage("agenda.read");
  const today = algDayStart();
  const rows = await db.select({
    id: s.appointments.id, startsAt: s.appointments.startsAt, type: s.appointments.type, status: s.appointments.status,
    chair: s.appointments.chair, arrivedAt: s.appointments.arrivedAt, patientId: s.patients.id,
    first: s.patients.firstName, last: s.patients.lastName, alerts: s.patients.allergies, conditions: s.patients.conditions,
    dentist: s.users.name, color: s.users.color,
  }).from(s.appointments)
    .innerJoin(s.patients, eq(s.patients.id, s.appointments.patientId))
    .leftJoin(s.users, eq(s.users.id, s.appointments.dentistId))
    .where(and(eq(s.appointments.clinicId, u.clinicId), gte(s.appointments.startsAt, today), lt(s.appointments.startsAt, new Date(today.getTime() + 86400000))))
    .orderBy(asc(s.appointments.startsAt));
  const medical = can(u.role, "medical.read");
  return (
    <Board
      canWrite={can(u.role, "agenda.write")}
      items={rows.map((r) => ({
        ...r, startsAt: r.startsAt.toISOString(), arrivedAt: r.arrivedAt?.toISOString() ?? null,
        hasAlert: medical && !!(r.alerts || r.conditions), alerts: undefined, conditions: undefined,
      }))}
    />
  );
}
