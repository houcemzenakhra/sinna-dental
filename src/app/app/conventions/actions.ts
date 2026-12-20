"use server";

import { z } from "zod";
import { and, eq, inArray, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema as s } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { run, UserError } from "@/lib/action";
import { assertPatient } from "@/lib/guards";
import { CONV_KINDS } from "@/lib/convention";
import { draftStatement } from "./data";

const uuid = z.string().uuid();
const convSchema = z.object({
  id: uuid.optional(),
  name: z.string().trim().min(2).max(120),
  kind: z.enum(Object.keys(CONV_KINDS) as [keyof typeof CONV_KINDS]),
  contact: z.string().trim().max(200).optional().or(z.literal("")),
  discountPct: z.coerce.number().int().min(0).max(100),
  coveragePct: z.coerce.number().int().min(0).max(100),
  annualCeiling: z.coerce.number().int().min(0).max(100_000_000).nullable().optional(),
  notes: z.string().trim().max(1000).optional().or(z.literal("")),
  active: z.boolean().optional(),
});

export async function saveConvention(input: z.input<typeof convSchema>) {
  return run(async () => {
    const u = await requirePermission("finance.write");
    const d = convSchema.parse(input);
    const vals = { name: d.name, kind: d.kind, contact: d.contact || null, discountPct: d.discountPct, coveragePct: d.coveragePct,
      annualCeiling: d.annualCeiling ?? null, notes: d.notes || null, ...(d.active === undefined ? {} : { active: d.active }) };
    if (d.id) {
      const r = await db.update(s.conventions).set(vals).where(and(eq(s.conventions.id, d.id), eq(s.conventions.clinicId, u.clinicId))).returning({ id: s.conventions.id });
      if (!r.length) throw new UserError("Convention introuvable");
    } else await db.insert(s.conventions).values({ clinicId: u.clinicId, ...vals });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "convention.save", details: d.name });
    revalidatePath("/app/conventions");
    return { ok: true, message: d.id ? "Convention mise à jour" : "Convention créée" };
  });
}

export async function setPatientConvention(patientId: string, conventionId: string | null, memberNo: string) {
  return run(async () => {
    const u = await requirePermission("patients.write");
    uuid.parse(patientId);
    await assertPatient(u.clinicId, patientId);
    if (conventionId) {
      uuid.parse(conventionId);
      const [c] = await db.select({ id: s.conventions.id }).from(s.conventions).where(and(eq(s.conventions.id, conventionId), eq(s.conventions.clinicId, u.clinicId), eq(s.conventions.active, true)));
      if (!c) throw new UserError("Convention introuvable");
    }
    await db.update(s.patients).set({ conventionId, memberNo: z.string().trim().max(40).parse(memberNo) || null }).where(eq(s.patients.id, patientId));
    await audit({ clinicId: u.clinicId, userId: u.id, action: "patient.convention", entity: "patient", entityId: patientId });
    revalidatePath(`/app/patients/${patientId}`);
    return { ok: true, message: conventionId ? "Prise en charge enregistrée" : "Prise en charge retirée" };
  });
}

/** Freezes the month's lines into a numbered statement; each act can only be billed once. */
export async function issueStatement(conventionId: string, period: string) {
  return run(async () => {
    const u = await requirePermission("finance.write");
    uuid.parse(conventionId);
    z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).parse(period);
    const id = await db.transaction(async (tx) => {
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${"conv:" + u.clinicId}))`);
      const d = await draftStatement(u.clinicId, conventionId, period, tx as unknown as typeof db);
      if (!d) throw new UserError("Convention introuvable");
      if (!d.lines.length) throw new UserError("Aucun acte à facturer pour ce mois");
      const [{ next }] = await tx.select({ next: sql<number>`COALESCE(MAX(${s.conventionStatements.number}), 0) + 1` }).from(s.conventionStatements).where(eq(s.conventionStatements.clinicId, u.clinicId));
      const [st] = await tx.insert(s.conventionStatements).values({ clinicId: u.clinicId, conventionId, number: next, period, total: d.total, organismTotal: d.organismTotal, lines: d.lines, createdBy: u.id })
        .returning({ id: s.conventionStatements.id });
      await tx.update(s.treatments).set({ conventionStatementId: st.id }).where(and(inArray(s.treatments.id, d.lines.map((l) => l.treatmentId)), isNull(s.treatments.conventionStatementId)));
      return { id: st.id, next, total: d.organismTotal };
    });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "convention.issue", details: `Relevé n° ${id.next} (${period}) : ${id.total} DA` });
    revalidatePath("/app/conventions");
    return { ok: true, message: `Relevé n° ${id.next} émis`, id: id.id };
  });
}

/** The organism paid: one numbered receipt per patient for their covered share, so balances stay right. */
export async function settleStatement(id: string, ref: string) {
  return run(async () => {
    const u = await requirePermission("finance.write");
    uuid.parse(id);
    const paidRef = z.string().trim().max(80).parse(ref) || null;
    const n = await db.transaction(async (tx) => {
      const [st] = await tx.update(s.conventionStatements).set({ status: "paid", paidAt: new Date(), paidRef })
        .where(and(eq(s.conventionStatements.id, id), eq(s.conventionStatements.clinicId, u.clinicId), eq(s.conventionStatements.status, "issued"))).returning();
      if (!st) throw new UserError("Relevé déjà réglé ou annulé");
      const [conv] = await tx.select({ name: s.conventions.name }).from(s.conventions).where(eq(s.conventions.id, st.conventionId));
      const byPatient = st.lines.reduce<Record<string, number>>((m, l) => { m[l.patientId] = (m[l.patientId] ?? 0) + l.organism; return m; }, {});
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${u.clinicId}))`);
      const [{ next }] = await tx.select({ next: sql<number>`COALESCE(MAX(${s.payments.receiptNo}), 0) + 1` }).from(s.payments).where(eq(s.payments.clinicId, u.clinicId));
      const rows = Object.entries(byPatient).filter(([, a]) => a > 0).map(([patientId, amount], i) => ({
        clinicId: u.clinicId, patientId, amount, method: "convention" as const, receiptNo: next + i, receivedBy: u.id,
        note: `${conv?.name ?? "Convention"} · relevé n° ${st.number}${paidRef ? ` · ${paidRef}` : ""}`,
      }));
      if (rows.length) await tx.insert(s.payments).values(rows);
      return { number: st.number, amount: st.organismTotal };
    });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "convention.settle", details: `Relevé n° ${n.number} : ${n.amount} DA` });
    revalidatePath("/app/conventions");
    revalidatePath("/app/finance");
    return { ok: true, message: `Relevé n° ${n.number} encaissé` };
  });
}

export async function cancelStatement(id: string) {
  return run(async () => {
    const u = await requirePermission("finance.write");
    uuid.parse(id);
    const st = await db.transaction(async (tx) => {
      const [st] = await tx.update(s.conventionStatements).set({ status: "cancelled" })
        .where(and(eq(s.conventionStatements.id, id), eq(s.conventionStatements.clinicId, u.clinicId), eq(s.conventionStatements.status, "issued"))).returning();
      if (!st) throw new UserError("Seul un relevé non réglé peut être annulé");
      await tx.update(s.treatments).set({ conventionStatementId: null }).where(eq(s.treatments.conventionStatementId, st.id));
      return st;
    });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "convention.cancel", details: `Relevé n° ${st.number}` });
    revalidatePath("/app/conventions");
    return { ok: true, message: `Relevé n° ${st.number} annulé : ses actes sont de nouveau facturables` };
  });
}
