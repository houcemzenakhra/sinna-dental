"use server";

import { z } from "zod";
import { and, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema as s } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { run, UserError } from "@/lib/action";
import { assertPatient } from "@/lib/guards";
import { splitInstallments } from "@/lib/installments";
import { formatDA } from "@/lib/utils";

const planSchema = z.object({
  patientId: z.string().uuid(),
  treatmentPlanId: z.string().uuid().optional().or(z.literal("")),
  label: z.string().trim().min(2, "Libellé requis").max(120),
  total: z.coerce.number().int().min(1000, "Montant minimum 1 000 DA").max(50_000_000),
  deposit: z.coerce.number().int().min(0).max(50_000_000).default(0),
  count: z.coerce.number().int().min(1, "Au moins une échéance").max(36, "36 échéances maximum"),
  everyMonths: z.coerce.number().int().min(1).max(6).default(1),
  firstDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide"),
});

export async function createPaymentPlan(input: z.input<typeof planSchema>) {
  return run(async () => {
    const u = await requirePermission("finance.write");
    const d = planSchema.parse(input);
    if (d.deposit >= d.total) throw new UserError("L'acompte doit être inférieur au total.");
    await assertPatient(u.clinicId, d.patientId);
    if (d.treatmentPlanId) {
      const [tp] = await db.select({ id: s.plans.id }).from(s.plans).where(and(eq(s.plans.id, d.treatmentPlanId), eq(s.plans.clinicId, u.clinicId), eq(s.plans.patientId, d.patientId)));
      if (!tp) throw new UserError("Plan de traitement introuvable");
    }
    const drafts = splitInstallments(d);
    const id = await db.transaction(async (tx) => {
      const [pp] = await tx.insert(s.paymentPlans).values({ clinicId: u.clinicId, patientId: d.patientId, treatmentPlanId: d.treatmentPlanId || null,
        label: d.label, total: d.total, createdBy: u.id }).returning({ id: s.paymentPlans.id });
      await tx.insert(s.installments).values(drafts.map((x) => ({ ...x, clinicId: u.clinicId, paymentPlanId: pp.id })));
      return pp.id;
    });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "paymentplan.create", entity: "patient", entityId: d.patientId, details: `${d.label} · ${formatDA(d.total)} en ${drafts.length} échéances` });
    revalidatePath(`/app/patients/${d.patientId}`);
    return { ok: true, id, message: `Échéancier créé : ${drafts.length} échéances` };
  });
}

/** Cashes one installment: creates a numbered receipt and links it, then closes the plan when nothing is left. */
export async function payInstallment(id: string, method: "cash" | "card" | "ccp" | "baridimob" | "cheque" | "transfer") {
  return run(async () => {
    const u = await requirePermission("finance.write");
    z.string().uuid().parse(id);
    z.enum(["cash", "card", "ccp", "baridimob", "cheque", "transfer"]).parse(method);
    const r = await db.transaction(async (tx) => {
      const [i] = await tx.select({ inst: s.installments, plan: s.paymentPlans }).from(s.installments)
        .innerJoin(s.paymentPlans, eq(s.paymentPlans.id, s.installments.paymentPlanId))
        .where(and(eq(s.installments.id, id), eq(s.installments.clinicId, u.clinicId))).for("update");
      if (!i) throw new UserError("Échéance introuvable");
      if (i.inst.paidAt) throw new UserError("Cette échéance est déjà encaissée.");
      if (i.plan.status !== "active") throw new UserError("Cet échéancier n'est plus actif.");
      // Serialise receipt numbering per clinic.
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${u.clinicId}))`);
      const [{ next }] = await tx.select({ next: sql<number>`COALESCE(MAX(${s.payments.receiptNo}), 0) + 1` }).from(s.payments).where(eq(s.payments.clinicId, u.clinicId));
      const [pay] = await tx.insert(s.payments).values({ clinicId: u.clinicId, patientId: i.plan.patientId, amount: i.inst.amount, method, receiptNo: next, receivedBy: u.id,
        note: `${i.plan.label} · échéance ${i.inst.seq}` }).returning({ id: s.payments.id });
      await tx.update(s.installments).set({ paidAt: new Date(), paymentId: pay.id }).where(eq(s.installments.id, id));
      const [{ left }] = await tx.select({ left: sql<number>`count(*)::int` }).from(s.installments).where(and(eq(s.installments.paymentPlanId, i.plan.id), isNull(s.installments.paidAt)));
      if (left === 0) await tx.update(s.paymentPlans).set({ status: "completed" }).where(eq(s.paymentPlans.id, i.plan.id));
      return { patientId: i.plan.patientId, amount: i.inst.amount, receiptNo: next, paymentId: pay.id, done: left === 0 };
    });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "payment.create", entity: "patient", entityId: r.patientId, details: `Reçu ${r.receiptNo}: ${r.amount} DA (échéance)` });
    revalidatePath(`/app/patients/${r.patientId}`);
    revalidatePath("/app/huddle");
    return { ok: true, id: r.paymentId, message: `${formatDA(r.amount)} encaissés · reçu n° ${r.receiptNo}${r.done ? " · échéancier soldé" : ""}` };
  });
}

export async function cancelPaymentPlan(id: string) {
  return run(async () => {
    const u = await requirePermission("finance.write");
    z.string().uuid().parse(id);
    const [pp] = await db.update(s.paymentPlans).set({ status: "cancelled" })
      .where(and(eq(s.paymentPlans.id, id), eq(s.paymentPlans.clinicId, u.clinicId), eq(s.paymentPlans.status, "active"))).returning();
    if (!pp) throw new UserError("Échéancier introuvable ou déjà clôturé");
    await audit({ clinicId: u.clinicId, userId: u.id, action: "paymentplan.cancel", entity: "patient", entityId: pp.patientId, details: pp.label });
    revalidatePath(`/app/patients/${pp.patientId}`);
    return { ok: true, message: "Échéancier annulé (les montants déjà encaissés restent acquis)" };
  });
}
