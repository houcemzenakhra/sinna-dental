import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { algDateStr, algDayStart } from "@/lib/utils";

/** Morning huddle data. Every query is scoped by clinic; callers decide which parts a role may see. */

export async function todaysPatients(clinicId: string) {
  const start = algDayStart(), end = new Date(start.getTime() + 86400_000);
  const r = await db.execute<{
    appt_id: string; starts_at: string; created_at: string; confirm_requested_at: string | null; type: string; status: string; dentist: string | null; color: string | null;
    patient_id: string; first_name: string; last_name: string; phone: string | null; allergies: string | null; conditions: string | null; medications: string | null;
    billed: number; paid: number; pending_value: number; pending_count: number; intake: string | null; overdue: number; last_visit: string | null;
  }>(sql`
    SELECT a.id AS appt_id, a.starts_at, a.created_at, a.confirm_requested_at, a.type, a.status, u.name AS dentist, u.color,
      p.id AS patient_id, p.first_name, p.last_name, p.phone, p.allergies, p.conditions, p.medications,
      COALESCE((SELECT SUM(price) FROM treatments t WHERE t.patient_id = p.id AND t.status = 'done'), 0)::int AS billed,
      COALESCE((SELECT SUM(amount) FROM payments y WHERE y.patient_id = p.id), 0)::int AS paid,
      COALESCE((SELECT SUM(t.price) FROM treatments t JOIN plans pl ON pl.id = t.plan_id
        WHERE t.patient_id = p.id AND pl.status = 'accepted' AND t.status IN ('planned','in_progress')), 0)::int AS pending_value,
      (SELECT COUNT(*) FROM treatments t JOIN plans pl ON pl.id = t.plan_id
        WHERE t.patient_id = p.id AND pl.status = 'accepted' AND t.status IN ('planned','in_progress'))::int AS pending_count,
      (SELECT f.status FROM intake_forms f WHERE f.patient_id = p.id ORDER BY (f.status = 'submitted') DESC, f.created_at DESC LIMIT 1) AS intake,
      COALESCE((SELECT SUM(i.amount) FROM installments i JOIN payment_plans pp ON pp.id = i.payment_plan_id
        WHERE pp.patient_id = p.id AND pp.status = 'active' AND i.paid_at IS NULL AND i.due_date < ${algDateStr(new Date())}::date), 0)::int AS overdue,
      (SELECT MAX(x.starts_at) FROM appointments x WHERE x.patient_id = p.id AND x.status = 'done' AND x.starts_at < ${start.toISOString()}::timestamptz) AS last_visit
    FROM appointments a
    JOIN patients p ON p.id = a.patient_id
    LEFT JOIN users u ON u.id = a.dentist_id
    WHERE a.clinic_id = ${clinicId} AND a.starts_at >= ${start.toISOString()}::timestamptz AND a.starts_at < ${end.toISOString()}::timestamptz
      AND a.status NOT IN ('cancelled')
    ORDER BY a.starts_at`);
  return r.rows;
}

export async function yesterdayNumbers(clinicId: string) {
  const today = algDayStart(), y = new Date(today.getTime() - 86400_000);
  // Saturday follows Friday (closed): "yesterday" for a Saturday huddle is Thursday.
  const from = new Date(today.getTime() + 3600_000).getUTCDay() === 6 ? new Date(today.getTime() - 2 * 86400_000) : y;
  const r = await db.execute<{ production: number; collections: number; done: number; no_show: number }>(sql`
    SELECT
      COALESCE((SELECT SUM(price) FROM treatments WHERE clinic_id = ${clinicId} AND status = 'done' AND done_at >= ${from.toISOString()}::timestamptz AND done_at < ${today.toISOString()}::timestamptz), 0)::int AS production,
      COALESCE((SELECT SUM(amount) FROM payments WHERE clinic_id = ${clinicId} AND created_at >= ${from.toISOString()}::timestamptz AND created_at < ${today.toISOString()}::timestamptz), 0)::int AS collections,
      (SELECT COUNT(*) FROM appointments WHERE clinic_id = ${clinicId} AND status = 'done' AND starts_at >= ${from.toISOString()}::timestamptz AND starts_at < ${today.toISOString()}::timestamptz)::int AS done,
      (SELECT COUNT(*) FROM appointments WHERE clinic_id = ${clinicId} AND status = 'no_show' AND starts_at >= ${from.toISOString()}::timestamptz AND starts_at < ${today.toISOString()}::timestamptz)::int AS no_show`);
  return { ...r.rows[0], from: from.toISOString() };
}

/** Case acceptance over the last 90 days, by count and by value, on plans that got a decision. */
export async function caseAcceptance(clinicId: string) {
  const r = await db.execute<{ accepted: number; refused: number; proposed: number; acc_value: number; all_value: number }>(sql`
    WITH p AS (
      SELECT pl.status, COALESCE((SELECT SUM(price) FROM treatments t WHERE t.plan_id = pl.id AND t.status <> 'cancelled'), 0) AS value
      FROM plans pl WHERE pl.clinic_id = ${clinicId} AND pl.created_at >= now() - interval '90 days')
    SELECT
      COUNT(*) FILTER (WHERE status IN ('accepted','completed'))::int AS accepted,
      COUNT(*) FILTER (WHERE status = 'refused')::int AS refused,
      COUNT(*) FILTER (WHERE status = 'proposed')::int AS proposed,
      COALESCE(SUM(value) FILTER (WHERE status IN ('accepted','completed')), 0)::int AS acc_value,
      COALESCE(SUM(value), 0)::int AS all_value
    FROM p`);
  const x = r.rows[0];
  const decided = x.accepted + x.refused;
  return { ...x, rate: decided ? Math.round((x.accepted / decided) * 100) : null, valueRate: x.all_value ? Math.round((x.acc_value / x.all_value) * 100) : null };
}

/** Accepted work with no future appointment: the money left on the table. */
export async function unscheduledTreatment(clinicId: string, limit = 15) {
  const r = await db.execute<{ id: string; first_name: string; last_name: string; phone: string | null; value: number; acts: number; labels: string; since: string }>(sql`
    SELECT p.id, p.first_name, p.last_name, p.phone,
      SUM(t.price)::int AS value, COUNT(*)::int AS acts, string_agg(DISTINCT t.label, ', ') AS labels, MIN(pl.created_at) AS since
    FROM treatments t
    JOIN plans pl ON pl.id = t.plan_id
    JOIN patients p ON p.id = t.patient_id
    WHERE t.clinic_id = ${clinicId} AND pl.status = 'accepted' AND t.status IN ('planned','in_progress') AND p.archived = false
      AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.patient_id = p.id AND a.starts_at >= now() AND a.status NOT IN ('cancelled','no_show'))
    GROUP BY p.id ORDER BY value DESC LIMIT ${limit}`);
  const total = await db.execute<{ total: number; patients: number }>(sql`
    SELECT COALESCE(SUM(t.price), 0)::int AS total, COUNT(DISTINCT t.patient_id)::int AS patients
    FROM treatments t JOIN plans pl ON pl.id = t.plan_id
    WHERE t.clinic_id = ${clinicId} AND pl.status = 'accepted' AND t.status IN ('planned','in_progress')
      AND NOT EXISTS (SELECT 1 FROM appointments a WHERE a.patient_id = t.patient_id AND a.starts_at >= now() AND a.status NOT IN ('cancelled','no_show'))`);
  return { rows: r.rows, ...total.rows[0] };
}

export async function overdueInstallments(clinicId: string) {
  const r = await db.execute<{ id: string; patient_id: string; first_name: string; last_name: string; phone: string | null; label: string; amount: number; due_date: string }>(sql`
    SELECT i.id, p.id AS patient_id, p.first_name, p.last_name, p.phone, pp.label, i.amount, i.due_date::text
    FROM installments i JOIN payment_plans pp ON pp.id = i.payment_plan_id JOIN patients p ON p.id = pp.patient_id
    WHERE i.clinic_id = ${clinicId} AND pp.status = 'active' AND i.paid_at IS NULL AND i.due_date < ${algDateStr(new Date())}::date
    ORDER BY i.due_date LIMIT 30`);
  return r.rows;
}

export async function pendingBookings(clinicId: string) {
  const r = await db.execute<{ n: number }>(sql`SELECT COUNT(*)::int AS n FROM booking_requests WHERE clinic_id = ${clinicId} AND kind = 'booking' AND status = 'new'`);
  return r.rows[0].n;
}
