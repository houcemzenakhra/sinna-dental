import { NextResponse } from "next/server";
import { and, eq, isNull, sql } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { verifyChargilySignature } from "@/lib/chargily";
import { open } from "@/lib/secret-box";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** Chargily webhook for a clinic's own account: cashes the installment with a numbered receipt. Idempotent. */
export async function POST(req: Request, { params }: { params: Promise<{ clinic: string }> }) {
  const { clinic } = await params;
  if (!/^[0-9a-f-]{36}$/.test(clinic)) return NextResponse.json({ error: "not found" }, { status: 404 });
  const [c] = await db.select({ key: s.clinics.chargilyKeyEnc }).from(s.clinics).where(eq(s.clinics.id, clinic));
  const raw = await req.text();
  if (!verifyChargilySignature(raw, req.headers.get("signature"), open(c?.key) ?? undefined)) return NextResponse.json({ error: "bad signature" }, { status: 403 });
  let evt: { type?: string; data?: { id?: string; amount?: number } };
  try { evt = JSON.parse(raw); } catch { return NextResponse.json({ error: "bad json" }, { status: 400 }); }
  const [pp] = evt.data?.id ? await db.select().from(s.portalPayments).where(and(eq(s.portalPayments.checkoutId, evt.data.id), eq(s.portalPayments.clinicId, clinic))) : [];
  if (!pp) return NextResponse.json({ ok: true, ignored: true });
  if (evt.type === "checkout.paid") {
    if (evt.data?.amount !== undefined && Number(evt.data.amount) !== pp.amount) return NextResponse.json({ error: "amount mismatch" }, { status: 409 });
    const r = await db.transaction(async (tx) => {
      const [claimed] = await tx.update(s.portalPayments).set({ status: "paid" }).where(and(eq(s.portalPayments.id, pp.id), eq(s.portalPayments.status, "pending"))).returning();
      if (!claimed) return null;
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${clinic}))`);
      const [{ next }] = await tx.select({ next: sql<number>`COALESCE(MAX(${s.payments.receiptNo}), 0) + 1` }).from(s.payments).where(eq(s.payments.clinicId, clinic));
      const [pay] = await tx.insert(s.payments).values({ clinicId: clinic, patientId: pp.patientId, amount: pp.amount, method: "card", receiptNo: next, note: "Paiement en ligne (espace patient)" })
        .returning({ id: s.payments.id });
      await tx.update(s.portalPayments).set({ paymentId: pay.id }).where(eq(s.portalPayments.id, pp.id));
      if (pp.installmentId) {
        await tx.update(s.installments).set({ paidAt: new Date(), paymentId: pay.id }).where(and(eq(s.installments.id, pp.installmentId), isNull(s.installments.paidAt)));
        const [{ left, planId }] = await tx.select({ left: sql<number>`count(*) FILTER (WHERE ${s.installments.paidAt} IS NULL)::int`, planId: sql<string>`max(${s.installments.paymentPlanId}::text)` })
          .from(s.installments).where(sql`${s.installments.paymentPlanId} = (SELECT payment_plan_id FROM installments WHERE id = ${pp.installmentId})`);
        if (left === 0) await tx.update(s.paymentPlans).set({ status: "completed" }).where(eq(s.paymentPlans.id, planId));
      }
      return next;
    });
    if (r) await audit({ clinicId: clinic, userId: null, action: "payment.create", entity: "patient", entityId: pp.patientId, details: `Reçu ${r}: ${pp.amount} DA (en ligne)` });
  } else if (["checkout.failed", "checkout.canceled", "checkout.expired"].includes(evt.type ?? "")) {
    await db.update(s.portalPayments).set({ status: "failed" }).where(and(eq(s.portalPayments.id, pp.id), eq(s.portalPayments.status, "pending")));
  }
  return NextResponse.json({ ok: true });
}
