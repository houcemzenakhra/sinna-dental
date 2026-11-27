import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { verifyChargilySignature } from "@/lib/chargily";
import { extendPaidUntil, type Period } from "@/lib/billing";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** Chargily Pay webhook: marks the invoice paid and extends the clinic's subscription. Idempotent. */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifyChargilySignature(raw, req.headers.get("signature"))) return NextResponse.json({ error: "bad signature" }, { status: 403 });
  let evt: { type?: string; data?: { id?: string; amount?: number; status?: string } };
  try { evt = JSON.parse(raw); } catch { return NextResponse.json({ error: "bad json" }, { status: 400 }); }
  const checkoutId = evt.data?.id;
  if (!checkoutId) return NextResponse.json({ ok: true });

  const [inv] = await db.select().from(s.invoices).where(eq(s.invoices.checkoutId, checkoutId)).limit(1);
  if (!inv) return NextResponse.json({ ok: true, ignored: "unknown checkout" });

  if (evt.type === "checkout.paid") {
    if (inv.status === "paid") return NextResponse.json({ ok: true, already: true });
    if (evt.data?.amount !== undefined && Number(evt.data.amount) !== inv.amount) {
      await audit({ clinicId: inv.clinicId, action: "billing.amount_mismatch", details: `${checkoutId}: ${evt.data.amount} ≠ ${inv.amount}` });
      return NextResponse.json({ error: "amount mismatch" }, { status: 409 });
    }
    await db.transaction(async (tx) => {
      const [upd] = await tx.update(s.invoices).set({ status: "paid", paidAt: new Date() })
        .where(and(eq(s.invoices.id, inv.id), eq(s.invoices.status, "pending"))).returning({ id: s.invoices.id });
      if (!upd) return; // a concurrent delivery already handled it
      const [c] = await tx.select({ paidUntil: s.clinics.paidUntil }).from(s.clinics).where(eq(s.clinics.id, inv.clinicId));
      await tx.update(s.clinics).set({ plan: inv.plan, paidUntil: extendPaidUntil(c?.paidUntil ?? null, inv.period as Period) }).where(eq(s.clinics.id, inv.clinicId));
    });
    await audit({ clinicId: inv.clinicId, action: "billing.paid", details: `${inv.plan} ${inv.period} ${inv.amount} DA` });
  } else if (evt.type === "checkout.failed" || evt.type === "checkout.canceled" || evt.type === "checkout.expired") {
    await db.update(s.invoices).set({ status: "failed" }).where(and(eq(s.invoices.id, inv.id), eq(s.invoices.status, "pending")));
  }
  return NextResponse.json({ ok: true });
}
