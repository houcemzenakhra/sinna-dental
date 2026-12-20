"use server";

import { z } from "zod";
import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema as s } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { run, UserError } from "@/lib/action";
import { assertPatient } from "@/lib/guards";
import { algDateStr } from "@/lib/utils";
import { DEFAULT_SHELF_DAYS, expandContents, packCode, packState, parseScan, PACK_LABEL } from "@/lib/steri";

const cycleSchema = z.object({
  sterilizer: z.string().trim().min(2, "Nom de l'autoclave requis").max(60),
  program: z.string().trim().min(2).max(60),
  contents: z.string().trim().min(2, "Indiquez au moins un sachet").max(3000),
  shelfDays: z.coerce.number().int().min(1).max(365).default(DEFAULT_SHELF_DAYS),
});

export async function createCycle(input: z.input<typeof cycleSchema>) {
  return run(async () => {
    const u = await requirePermission("steri.manage");
    const d = cycleSchema.parse(input);
    const packs = expandContents(d.contents);
    if (!packs.length) throw new UserError("Indiquez au moins un sachet");
    const expires = algDateStr(new Date(Date.now() + d.shelfDays * 86400_000));
    const r = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${"steri" + u.clinicId}))`);
      const [{ next }] = await tx.select({ next: sql<number>`COALESCE(MAX(${s.steriCycles.cycleNo}), 0) + 1` }).from(s.steriCycles).where(eq(s.steriCycles.clinicId, u.clinicId));
      const [c] = await tx.insert(s.steriCycles).values({ clinicId: u.clinicId, cycleNo: next, sterilizer: d.sterilizer, program: d.program, operatorId: u.id })
        .returning({ id: s.steriCycles.id, cycleNo: s.steriCycles.cycleNo });
      await tx.insert(s.steriPacks).values(packs.map((contents, i) => ({ clinicId: u.clinicId, cycleId: c.id, code: packCode(c.cycleNo, i + 1), contents, expiresOn: expires })));
      return c;
    });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "steri.cycle", details: `Cycle ${r.cycleNo} · ${packs.length} sachets` });
    revalidatePath("/app/sterilization");
    return { ok: true, id: r.id, message: `Cycle n° ${r.cycleNo} lancé : ${packs.length} sachets en quarantaine jusqu'à validation` };
  });
}

const releaseSchema = z.object({
  id: z.string().uuid(),
  result: z.enum(["passed", "failed"]),
  indicator: z.string().trim().min(2, "Indiquez le résultat de l'indicateur").max(200),
  notes: z.string().trim().max(500).optional().default(""),
});

/** Validates (or rejects) a cycle. A failed cycle blocks its pouches and lists exposed patients. */
export async function releaseCycle(input: z.input<typeof releaseSchema>) {
  return run(async () => {
    const u = await requirePermission("steri.manage");
    const d = releaseSchema.parse(input);
    const [c] = await db.update(s.steriCycles).set({ status: d.result, indicator: d.indicator, notes: d.notes || null, releasedBy: u.id, releasedAt: new Date() })
      .where(and(eq(s.steriCycles.id, d.id), eq(s.steriCycles.clinicId, u.clinicId))).returning();
    if (!c) throw new UserError("Cycle introuvable");
    const [{ used }] = await db.select({ used: sql<number>`count(*) FILTER (WHERE ${s.steriPacks.usedAt} IS NOT NULL)::int` }).from(s.steriPacks).where(eq(s.steriPacks.cycleId, c.id));
    await audit({ clinicId: u.clinicId, userId: u.id, action: `steri.${d.result}`, details: `Cycle ${c.cycleNo} · ${d.indicator}` });
    revalidatePath("/app/sterilization");
    return { ok: true, message: d.result === "passed" ? `Cycle n° ${c.cycleNo} validé : sachets utilisables`
      : used ? `Cycle n° ${c.cycleNo} non conforme : ${used} patient(s) à contacter` : `Cycle n° ${c.cycleNo} non conforme : sachets bloqués` };
  });
}

const useSchema = z.object({ scan: z.string().min(3).max(300), patientId: z.string().uuid("Choisissez le patient") });

/** Scans a pouch at the chair and links it to the patient. Refuses anything not ready. */
export async function usePack(input: z.input<typeof useSchema>) {
  return run(async () => {
    const u = await requirePermission("steri.manage");
    const d = useSchema.parse(input);
    const code = parseScan(d.scan);
    if (!code) throw new UserError("Code de sachet illisible");
    await assertPatient(u.clinicId, d.patientId);
    const [p] = await db.select({ pack: s.steriPacks, cycle: s.steriCycles }).from(s.steriPacks).innerJoin(s.steriCycles, eq(s.steriCycles.id, s.steriPacks.cycleId))
      .where(and(eq(s.steriPacks.clinicId, u.clinicId), eq(s.steriPacks.code, code)));
    if (!p) throw new UserError(`Sachet ${code} inconnu`);
    const st = packState({ cycleStatus: p.cycle.status, expiresOn: p.pack.expiresOn, usedAt: p.pack.usedAt }, algDateStr(new Date()));
    if (st !== "ready") throw new UserError(`Sachet ${code} : ${PACK_LABEL[st].toLowerCase()}. Ne pas utiliser.`);
    const [done] = await db.update(s.steriPacks).set({ usedAt: new Date(), usedPatientId: d.patientId, usedBy: u.id })
      .where(and(eq(s.steriPacks.id, p.pack.id), isNull(s.steriPacks.usedAt))).returning({ id: s.steriPacks.id });
    if (!done) throw new UserError("Ce sachet vient d'être utilisé");
    await audit({ clinicId: u.clinicId, userId: u.id, action: "steri.use", entity: "patient", entityId: d.patientId, details: `${code} · ${p.pack.contents}` });
    revalidatePath("/app/sterilization");
    revalidatePath(`/app/patients/${d.patientId}`);
    return { ok: true, message: `${code} (${p.pack.contents}) tracé dans le dossier` };
  });
}
