import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/** Chargily Pay v2 (Edahabia / CIB). The secret key decides test vs live together with the base URL. */
const base = (mode = process.env.CHARGILY_MODE) => (mode === "live" ? "https://pay.chargily.net/api/v2" : "https://pay.chargily.net/test/api/v2");
export const chargilyConfigured = () => !!process.env.CHARGILY_SECRET_KEY;

export async function createCheckout(input: {
  amount: number; successUrl: string; failureUrl: string; webhookUrl: string; description: string; invoiceId: string; method: "edahabia" | "cib";
  /** A clinic's own key and mode (patient payments); defaults to Sinna's account (subscriptions). */
  secretKey?: string; mode?: string; locale?: "fr" | "ar";
}) {
  const res = await fetch(`${base(input.secretKey ? input.mode : undefined)}/checkouts`, {
    method: "POST",
    headers: { Authorization: `Bearer ${input.secretKey ?? process.env.CHARGILY_SECRET_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      amount: input.amount, currency: "dzd", payment_method: input.method, locale: input.locale ?? "fr",
      success_url: input.successUrl, failure_url: input.failureUrl, webhook_endpoint: input.webhookUrl,
      description: input.description, metadata: [{ invoice_id: input.invoiceId }], chargily_pay_fees_allocation: "merchant",
    }),
    signal: AbortSignal.timeout(15_000),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || !body?.checkout_url) throw new Error(`Chargily ${res.status}: ${body?.message ?? "réponse invalide"}`);
  return { id: String(body.id), url: String(body.checkout_url) };
}

/** Webhooks carry an HMAC-SHA256 (hex) of the raw body, keyed with the API secret, in the `signature` header. */
export function verifyChargilySignature(raw: string, signature: string | null, secret = process.env.CHARGILY_SECRET_KEY) {
  if (!secret || !signature || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  const expected = createHmac("sha256", secret).update(raw).digest();
  return timingSafeEqual(expected, Buffer.from(signature, "hex"));
}
