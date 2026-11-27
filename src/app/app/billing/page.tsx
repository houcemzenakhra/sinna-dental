import { desc, eq } from "drizzle-orm";
import { requirePage, subscriptionState } from "@/lib/auth/session";
import { db, schema as s } from "@/lib/db";
import { chargilyConfigured } from "@/lib/chargily";
import { BillingView } from "./billing-view";

export const metadata = { title: "Abonnement" };

export default async function Billing({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const u = await requirePage("billing.manage");
  const { status } = await searchParams;
  const invoices = await db.select().from(s.invoices).where(eq(s.invoices.clinicId, u.clinicId)).orderBy(desc(s.invoices.createdAt)).limit(24);
  const st = subscriptionState(u.clinic);
  return (
    <BillingView
      status={status ?? null}
      online={chargilyConfigured()}
      current={{ plan: u.clinic.plan, state: st.status, until: st.until?.toISOString() ?? null }}
      ccp={{ account: process.env.BILLING_CCP ?? "", holder: process.env.BILLING_HOLDER ?? "" }}
      invoices={invoices.map((i) => ({ id: i.id, plan: i.plan, period: i.period, amount: i.amount, provider: i.provider, status: i.status, createdAt: i.createdAt.toISOString(), paidAt: i.paidAt?.toISOString() ?? null }))}
    />
  );
}
