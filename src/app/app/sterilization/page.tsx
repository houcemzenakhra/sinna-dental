import { and, desc, eq, gte, inArray, lt } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { db, schema as s } from "@/lib/db";
import { algDateStr, algDayStart } from "@/lib/utils";
import { packState } from "@/lib/steri";
import { SterilizationView } from "./sterilization-view";

export const metadata = { title: "Stérilisation" };

export default async function SterilizationPage() {
  const u = await requirePage("steri.manage");
  const today = algDateStr(new Date());
  const day0 = algDayStart();
  const [cycles, packs, patientsToday] = await Promise.all([
    db.select().from(s.steriCycles).where(eq(s.steriCycles.clinicId, u.clinicId)).orderBy(desc(s.steriCycles.cycleNo)).limit(40),
    db.select({ p: s.steriPacks, first: s.patients.firstName, last: s.patients.lastName, phone: s.patients.phone })
      .from(s.steriPacks).leftJoin(s.patients, eq(s.patients.id, s.steriPacks.usedPatientId))
      .where(eq(s.steriPacks.clinicId, u.clinicId)).orderBy(desc(s.steriPacks.code)).limit(600),
    db.selectDistinct({ id: s.patients.id, first: s.patients.firstName, last: s.patients.lastName, time: s.appointments.startsAt })
      .from(s.appointments).innerJoin(s.patients, eq(s.patients.id, s.appointments.patientId))
      .where(and(eq(s.appointments.clinicId, u.clinicId), gte(s.appointments.startsAt, day0), lt(s.appointments.startsAt, new Date(day0.getTime() + 86400_000)),
        inArray(s.appointments.status, ["booked", "confirmed", "arrived", "in_chair", "done"]))).orderBy(s.appointments.startsAt),
  ]);
  const cycleById = new Map(cycles.map((c) => [c.id, c]));
  return (
    <SterilizationView
      cycles={cycles.map((c) => {
        const mine = packs.filter((x) => x.p.cycleId === c.id);
        return {
          id: c.id, cycleNo: c.cycleNo, sterilizer: c.sterilizer, program: c.program, status: c.status, indicator: c.indicator, notes: c.notes,
          createdAt: c.createdAt.toISOString(), releasedAt: c.releasedAt?.toISOString() ?? null, total: mine.length, used: mine.filter((x) => x.p.usedAt).length,
          exposed: c.status === "failed" ? mine.filter((x) => x.p.usedPatientId).map((x) => ({ code: x.p.code, patientId: x.p.usedPatientId!, name: `${x.last} ${x.first}`, phone: x.phone, usedAt: x.p.usedAt!.toISOString() })) : [],
        };
      })}
      packs={packs.filter((x) => cycleById.has(x.p.cycleId)).map((x) => {
        const c = cycleById.get(x.p.cycleId)!;
        return { code: x.p.code, contents: x.p.contents, expiresOn: x.p.expiresOn, cycleNo: c.cycleNo,
          state: packState({ cycleStatus: c.status, expiresOn: x.p.expiresOn, usedAt: x.p.usedAt }, today),
          usedAt: x.p.usedAt?.toISOString() ?? null, patient: x.p.usedPatientId ? { id: x.p.usedPatientId, name: `${x.last} ${x.first}` } : null };
      })}
      patientsToday={[...new Map(patientsToday.map((p) => [p.id, { id: p.id, name: `${p.last} ${p.first}`, time: p.time.toISOString() }])).values()]}
    />
  );
}
