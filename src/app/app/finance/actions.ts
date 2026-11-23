"use server";

import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { run, UserError } from "@/lib/action";
import { assertPatient } from "@/lib/guards";

const paySchema = z.object({
  patientId: z.string().uuid(),
  amount: z.coerce.number().int("Montant entier en DA").min(1, "Montant invalide").max(10_000_000, "Montant trop élevé"),
  method: z.enum(["cash", "card", "ccp", "baridimob", "cheque", "transfer"]),
  note: z.string().max(200).optional(),
});

export async function addPayment(input: z.input<typeof paySchema>) {
  return run(async () => {
    const u = await requirePermission("finance.write");
    const d = paySchema.parse(input);
    await assertPatient(u.clinicId, d.patientId);
    const [{ next }] = await db.select({ next: sql<number>`COALESCE(MAX(${s.payments.receiptNo}), 0) + 1` })
      .from(s.payments).where(eq(s.payments.clinicId, u.clinicId));
    const [p] = await db.insert(s.payments).values({
      clinicId: u.clinicId, patientId: d.patientId, amount: d.amount, method: d.method, note: d.note || null, receiptNo: next, receivedBy: u.id,
    }).returning({ id: s.payments.id });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "payment.create", entity: "patient", entityId: d.patientId, details: `Reçu ${next}: ${d.amount} DA (${d.method})` });
    return { ok: true, id: p.id, message: `Paiement de ${new Intl.NumberFormat("fr-FR").format(d.amount)} DA enregistré` };
  });
}

const expSchema = z.object({
  label: z.string().min(2, "Libellé requis").max(120),
  category: z.enum(["Loyer", "Salaires", "Charges", "Fournitures", "Laboratoire", "Équipement", "Impôts", "Autre"]),
  amount: z.coerce.number().int().min(1, "Montant invalide").max(100_000_000),
  spentOn: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date invalide"),
});

export async function addExpense(input: z.input<typeof expSchema>) {
  return run(async () => {
    const u = await requirePermission("expenses.write");
    const d = expSchema.parse(input);
    await db.insert(s.expenses).values({ ...d, clinicId: u.clinicId, createdBy: u.id });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "expense.create", details: `${d.label}: ${d.amount} DA` });
    return { ok: true, message: "Dépense enregistrée" };
  });
}

export async function deleteExpense(id: string) {
  return run(async () => {
    const u = await requirePermission("expenses.write");
    z.string().uuid().parse(id);
    const [e] = await db.delete(s.expenses).where(and(eq(s.expenses.id, id), eq(s.expenses.clinicId, u.clinicId))).returning();
    if (!e) throw new UserError("Dépense introuvable");
    await audit({ clinicId: u.clinicId, userId: u.id, action: "expense.delete", details: `${e.label}: ${e.amount} DA` });
    return { ok: true, message: "Dépense supprimée" };
  });
}
