import "server-only";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { noShowRisk, type Risk } from "@/lib/noshow";

type Appt = { id: string; patientId: string; startsAt: Date; createdAt?: Date | null; status: string; confirmRequestedAt?: Date | null };

/** Risk for a set of appointments, with one grouped query for the patients' history and balances. */
export async function risksFor(clinicId: string, appts: Appt[]): Promise<Map<string, Risk>> {
  const out = new Map<string, Risk>();
  const ids = [...new Set(appts.map((a) => a.patientId))];
  if (!ids.length) return out;
  const rows = await db.execute<{ patient_id: string; visits: number; no_shows: number; cancels: number; billed: number; paid: number }>(sql`
    SELECT p.id AS patient_id,
      (SELECT COUNT(*) FROM appointments a WHERE a.patient_id = p.id AND a.status = 'done' AND a.starts_at < now())::int AS visits,
      (SELECT COUNT(*) FROM appointments a WHERE a.patient_id = p.id AND a.status = 'no_show' AND a.starts_at < now())::int AS no_shows,
      (SELECT COUNT(*) FROM appointments a WHERE a.patient_id = p.id AND a.status = 'cancelled' AND a.starts_at > now() - interval '1 year')::int AS cancels,
      COALESCE((SELECT SUM(price) FROM treatments t WHERE t.patient_id = p.id AND t.status = 'done'), 0)::int AS billed,
      COALESCE((SELECT SUM(amount) FROM payments y WHERE y.patient_id = p.id), 0)::int AS paid
    FROM patients p WHERE p.clinic_id = ${clinicId} AND p.id IN (${sql.join(ids.map((i) => sql`${i}::uuid`), sql`, `)})`);
  const stats = new Map(rows.rows.map((r) => [r.patient_id, r]));
  for (const a of appts) {
    const st = stats.get(a.patientId);
    out.set(a.id, noShowRisk({
      startsAt: a.startsAt, bookedAt: a.createdAt ?? a.startsAt, status: a.status,
      pastVisits: st?.visits ?? 0, pastNoShows: st?.no_shows ?? 0, pastCancels: st?.cancels ?? 0,
      balanceDue: Math.max(0, (st?.billed ?? 0) - (st?.paid ?? 0)), confirmRequested: !!a.confirmRequestedAt,
    }));
  }
  return out;
}
