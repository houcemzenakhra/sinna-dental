"use server";

import { z } from "zod";
import { requirePermission } from "@/lib/auth/session";
import { db, schema as s } from "@/lib/db";
import { audit } from "@/lib/audit";
import { run, UserError } from "@/lib/action";
import { PLANS, priceOf } from "@/lib/billing";
import { chargilyConfigured, createCheckout } from "@/lib/chargily";
import { appUrl, mailLayout, sendMail } from "@/lib/mail";
import { eq } from "drizzle-orm";

const input = z.object({ plan: z.enum(["solo", "cabinet", "centre"]), period: z.enum(["monthly", "yearly"]), method: z.enum(["edahabia", "cib"]).default("edahabia") });

export async function startCheckout(raw: z.input<typeof input>) {
  return run(async () => {
    const u = await requirePermission("billing.manage");
    if (process.env.DEMO_MODE === "true" && u.isDemo) throw new UserError("Le paiement est désactivé sur la clinique de démonstration.");
    if (!chargilyConfigured()) throw new UserError("Le paiement en ligne n'est pas encore activé. Utilisez le virement CCP ci-dessous.");
    const d = input.parse(raw);
    const amount = priceOf(d.plan, d.period);
    const [inv] = await db.insert(s.invoices).values({ clinicId: u.clinicId, plan: d.plan, period: d.period, amount, createdBy: u.id })
      .returning({ id: s.invoices.id });
    const base = appUrl();
    try {
      const co = await createCheckout({
        amount, method: d.method, invoiceId: inv.id,
        description: `Sinna ${PLANS[d.plan].name} (${d.period === "yearly" ? "annuel" : "mensuel"}) · ${u.clinicName}`.slice(0, 190),
        successUrl: `${base}/app/billing?status=success`, failureUrl: `${base}/app/billing?status=failed`, webhookUrl: `${base}/api/billing/webhook`,
      });
      await db.update(s.invoices).set({ checkoutId: co.id }).where(eq(s.invoices.id, inv.id));
      await audit({ clinicId: u.clinicId, userId: u.id, action: "billing.checkout", details: `${d.plan} ${d.period} ${amount} DA` });
      return { ok: true, data: { url: co.url } };
    } catch (e) {
      await db.update(s.invoices).set({ status: "failed" }).where(eq(s.invoices.id, inv.id));
      console.error(e);
      throw new UserError("Chargily ne répond pas. Réessayez dans un instant.");
    }
  });
}

/** CCP / bank transfer: records the request; the Sinna team activates it once the transfer is seen. */
export async function requestManualPayment(raw: z.input<typeof input> & { reference: string }) {
  return run(async () => {
    const u = await requirePermission("billing.manage");
    if (process.env.DEMO_MODE === "true" && u.isDemo) throw new UserError("Désactivé sur la clinique de démonstration.");
    const d = input.parse(raw);
    const ref = z.string().trim().min(3, "Référence du virement requise").max(80).parse(raw.reference);
    const amount = priceOf(d.plan, d.period);
    await db.insert(s.invoices).values({ clinicId: u.clinicId, plan: d.plan, period: d.period, amount, provider: "transfer", checkoutId: ref, status: "awaiting_transfer", createdBy: u.id });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "billing.transfer_declared", details: `${d.plan} ${d.period} ${amount} DA · ${ref}` });
    if (process.env.BILLING_EMAIL) {
      await sendMail({ to: process.env.BILLING_EMAIL, subject: `Virement déclaré : ${u.clinicName}`,
        text: `${u.clinicName} (${u.email}) déclare un virement de ${amount} DA pour ${d.plan}/${d.period}. Référence : ${ref}`,
        html: mailLayout("Virement déclaré", `<p><b>${u.clinicName.replace(/[<>&]/g, "")}</b> déclare un virement de <b>${amount} DA</b> (${d.plan}, ${d.period}).</p><p>Référence : ${ref.replace(/[<>&]/g, "")}</p><p>Activer : <code>node scripts/activate-invoice.mjs &lt;id&gt;</code></p>`) });
    }
    return { ok: true, message: "Virement enregistré : l'abonnement sera activé dès réception (sous 48 h ouvrées)." };
  });
}
