import "server-only";
import { and, asc, desc, eq, gte, lt, sql, ilike, or, inArray } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { algDayStart } from "@/lib/utils";

/** Every query in this file takes the caller's clinicId so tenants can never read each other's data. */

export async function patientBalances(clinicId: string, patientIds?: string[]) {
  const filter = patientIds?.length ? sql`AND p.id IN (${sql.join(patientIds.map((x) => sql`${x}::uuid`), sql`, `)})` : sql``;
  const rows = await db.execute<{ id: string; billed: number; paid: number }>(sql`
    SELECT p.id,
      COALESCE((SELECT SUM(price) FROM treatments t WHERE t.patient_id = p.id AND t.status = 'done'), 0)::int AS billed,
      COALESCE((SELECT SUM(amount) FROM payments y WHERE y.patient_id = p.id), 0)::int AS paid
    FROM patients p WHERE p.clinic_id = ${clinicId} ${filter}`);
  return new Map(rows.rows.map((r) => [r.id, { billed: r.billed, paid: r.paid, due: r.billed - r.paid }]));
}

export async function dashboardData(clinicId: string) {
  const today = algDayStart();
  const tomorrow = new Date(today.getTime() + 86400000);
  const monthStart = new Date(today); monthStart.setUTCDate(1);

  const [appts, [{ paidToday }], [{ paidMonth }], [{ billedMonth }], [{ newPatients }], debt, lowStock, labDue, revenue] = await Promise.all([
    db.select({
      id: s.appointments.id, startsAt: s.appointments.startsAt, endsAt: s.appointments.endsAt, type: s.appointments.type,
      status: s.appointments.status, chair: s.appointments.chair,
      patientId: s.patients.id, first: s.patients.firstName, last: s.patients.lastName,
      dentist: s.users.name, color: s.users.color,
    }).from(s.appointments)
      .innerJoin(s.patients, eq(s.patients.id, s.appointments.patientId))
      .leftJoin(s.users, eq(s.users.id, s.appointments.dentistId))
      .where(and(eq(s.appointments.clinicId, clinicId), gte(s.appointments.startsAt, today), lt(s.appointments.startsAt, tomorrow)))
      .orderBy(asc(s.appointments.startsAt)),
    db.select({ paidToday: sql<number>`COALESCE(SUM(${s.payments.amount}),0)::int` }).from(s.payments)
      .where(and(eq(s.payments.clinicId, clinicId), gte(s.payments.createdAt, today))),
    db.select({ paidMonth: sql<number>`COALESCE(SUM(${s.payments.amount}),0)::int` }).from(s.payments)
      .where(and(eq(s.payments.clinicId, clinicId), gte(s.payments.createdAt, monthStart))),
    db.select({ billedMonth: sql<number>`COALESCE(SUM(${s.treatments.price}),0)::int` }).from(s.treatments)
      .where(and(eq(s.treatments.clinicId, clinicId), eq(s.treatments.status, "done"), gte(s.treatments.doneAt, monthStart))),
    db.select({ newPatients: sql<number>`count(*)::int` }).from(s.patients)
      .where(and(eq(s.patients.clinicId, clinicId), gte(s.patients.createdAt, monthStart))),
    db.execute<{ total: number; count: number }>(sql`
      SELECT COALESCE(SUM(due),0)::int AS total, COUNT(*) FILTER (WHERE due > 0)::int AS count FROM (
        SELECT p.id,
          COALESCE((SELECT SUM(price) FROM treatments t WHERE t.patient_id = p.id AND t.status='done'),0)
          - COALESCE((SELECT SUM(amount) FROM payments y WHERE y.patient_id = p.id),0) AS due
        FROM patients p WHERE p.clinic_id = ${clinicId}) x WHERE due > 0`),
    db.select().from(s.inventory).where(and(eq(s.inventory.clinicId, clinicId), sql`${s.inventory.quantity} <= ${s.inventory.minQuantity}`)).limit(5),
    db.select({ id: s.labOrders.id, item: s.labOrders.item, dueDate: s.labOrders.dueDate, status: s.labOrders.status, first: s.patients.firstName, last: s.patients.lastName })
      .from(s.labOrders).innerJoin(s.patients, eq(s.patients.id, s.labOrders.patientId))
      .where(and(eq(s.labOrders.clinicId, clinicId), inArray(s.labOrders.status, ["to_send", "sent", "received"])))
      .orderBy(asc(s.labOrders.dueDate)).limit(5),
    monthlyRevenue(clinicId, 6),
  ]);

  return {
    appts, paidToday, paidMonth, billedMonth, newPatients,
    debtTotal: debt.rows[0]?.total ?? 0, debtCount: debt.rows[0]?.count ?? 0,
    lowStock, labDue, revenue,
  };
}

export async function monthlyRevenue(clinicId: string, months: number) {
  const r = await db.execute<{ m: string; paid: number; billed: number; expenses: number }>(sql`
    WITH m AS (
      SELECT generate_series(date_trunc('month', now() AT TIME ZONE 'Africa/Algiers') - (${months - 1} || ' months')::interval,
                             date_trunc('month', now() AT TIME ZONE 'Africa/Algiers'), interval '1 month') AS m)
    SELECT to_char(m.m, 'YYYY-MM') AS m,
      COALESCE((SELECT SUM(amount) FROM payments WHERE clinic_id = ${clinicId} AND date_trunc('month', created_at AT TIME ZONE 'Africa/Algiers') = m.m),0)::int AS paid,
      COALESCE((SELECT SUM(price) FROM treatments WHERE clinic_id = ${clinicId} AND status='done' AND date_trunc('month', done_at AT TIME ZONE 'Africa/Algiers') = m.m),0)::int AS billed,
      COALESCE((SELECT SUM(amount) FROM expenses WHERE clinic_id = ${clinicId} AND date_trunc('month', spent_on) = m.m),0)::int AS expenses
    FROM m ORDER BY m.m`);
  return r.rows;
}

export async function searchPatients(clinicId: string, q: string, archived = false, limit = 60) {
  const term = q.trim();
  const where = [eq(s.patients.clinicId, clinicId), eq(s.patients.archived, archived)];
  if (term) {
    const like = `%${term.replace(/[%_\\]/g, "")}%`;
    const asNum = Number(term);
    where.push(or(
      ilike(s.patients.firstName, like), ilike(s.patients.lastName, like), ilike(s.patients.phone, like),
      sql`(${s.patients.firstName} || ' ' || ${s.patients.lastName}) ILIKE ${like}`,
      sql`(${s.patients.lastName} || ' ' || ${s.patients.firstName}) ILIKE ${like}`,
      ...(Number.isInteger(asNum) ? [eq(s.patients.fileNo, asNum)] : []),
    )!);
  }
  return db.select().from(s.patients).where(and(...where)).orderBy(desc(s.patients.createdAt)).limit(limit);
}

export async function getPatient(clinicId: string, id: string) {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const [p] = await db.select().from(s.patients).where(and(eq(s.patients.clinicId, clinicId), eq(s.patients.id, id))).limit(1);
  return p ?? null;
}

export async function clinicDentists(clinicId: string) {
  return db.select({ id: s.users.id, name: s.users.name, color: s.users.color }).from(s.users)
    .where(and(eq(s.users.clinicId, clinicId), eq(s.users.active, true), inArray(s.users.role, ["owner", "dentist"])))
    .orderBy(asc(s.users.name));
}

export async function clinicActs(clinicId: string) {
  return db.select().from(s.acts).where(and(eq(s.acts.clinicId, clinicId), eq(s.acts.active, true))).orderBy(asc(s.acts.category), asc(s.acts.price));
}
