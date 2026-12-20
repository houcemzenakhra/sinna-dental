import "server-only";
import { and, eq, gte, inArray, isNull, lt, ne, sql } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { buildStatement, periodRange, type RawLine } from "@/lib/convention";
import { algDateStr } from "@/lib/utils";

/** Not-yet-billed done acts of the convention's patients in a month, priced with the yearly ceiling already used. */
export async function draftStatement(clinicId: string, conventionId: string, period: string, exec: typeof db = db) {
  const [conv] = await exec.select().from(s.conventions).where(and(eq(s.conventions.id, conventionId), eq(s.conventions.clinicId, clinicId)));
  if (!conv) return null;
  const { from, to } = periodRange(period);
  const rows = await exec.select({
    treatmentId: s.treatments.id, doneAt: s.treatments.doneAt, patientId: s.patients.id, first: s.patients.firstName, last: s.patients.lastName,
    memberNo: s.patients.memberNo, code: s.acts.code, label: s.treatments.label, tooth: s.treatments.tooth, price: s.treatments.price,
  }).from(s.treatments).innerJoin(s.patients, eq(s.patients.id, s.treatments.patientId)).leftJoin(s.acts, eq(s.acts.id, s.treatments.actId))
    .where(and(eq(s.treatments.clinicId, clinicId), eq(s.patients.conventionId, conventionId), eq(s.treatments.status, "done"),
      isNull(s.treatments.conventionStatementId), gte(s.treatments.doneAt, from), lt(s.treatments.doneAt, to)));
  const lines: RawLine[] = rows.map((r) => ({ treatmentId: r.treatmentId, date: algDateStr(r.doneAt!), patientId: r.patientId, patient: `${r.last} ${r.first}`,
    memberNo: r.memberNo, code: r.code, label: r.label, tooth: r.tooth, price: r.price }));
  const used: Record<string, number> = {};
  if (conv.annualCeiling != null && lines.length) {
    const year = period.slice(0, 4);
    const prev = await exec.select({ lines: s.conventionStatements.lines }).from(s.conventionStatements)
      .where(and(eq(s.conventionStatements.conventionId, conventionId), ne(s.conventionStatements.status, "cancelled"), sql`left(${s.conventionStatements.period}, 4) = ${year}`));
    for (const st of prev) for (const l of st.lines) used[l.patientId] = (used[l.patientId] ?? 0) + l.organism;
  }
  return { conv, ...buildStatement(lines, conv, used) };
}

export async function conventionPatients(clinicId: string, ids: string[]) {
  if (!ids.length) return new Map<string, number>();
  const rows = await db.select({ id: s.patients.conventionId, n: sql<number>`count(*)::int` }).from(s.patients)
    .where(and(eq(s.patients.clinicId, clinicId), inArray(s.patients.conventionId, ids), eq(s.patients.archived, false))).groupBy(s.patients.conventionId);
  return new Map(rows.map((r) => [r.id!, r.n]));
}
