import "server-only";
import { toIntl } from "./reminder-text";

/**
 * Generic HTTP SMS gateway. Algerian aggregators and international providers all accept some
 * variant of "POST {to, text, from} with an API key"; set SMS_PROVIDER_URL, SMS_API_KEY and
 * SMS_SENDER to connect one. SMS_PROVIDER_FORMAT=form sends application/x-www-form-urlencoded.
 * Without configuration, reminders fall back to one-click WhatsApp links on the Reminders page.
 */
export const smsConfigured = () => !!(process.env.SMS_PROVIDER_URL && process.env.SMS_API_KEY);

export async function sendSms(phone: string, text: string): Promise<{ sent: boolean; error?: string }> {
  if (!smsConfigured()) return { sent: false, error: "Aucun fournisseur SMS configuré" };
  const to = toIntl(phone);
  if (!to) return { sent: false, error: "Numéro invalide" };
  const payload = { to, text, from: process.env.SMS_SENDER ?? "SINNA" };
  const form = process.env.SMS_PROVIDER_FORMAT === "form";
  try {
    const res = await fetch(process.env.SMS_PROVIDER_URL!, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.SMS_API_KEY}`,
        "Content-Type": form ? "application/x-www-form-urlencoded" : "application/json",
      },
      body: form ? new URLSearchParams(payload).toString() : JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { sent: false, error: `Fournisseur : HTTP ${res.status}` };
    return { sent: true };
  } catch (e) {
    return { sent: false, error: e instanceof Error ? e.message.slice(0, 120) : "Erreur réseau" };
  }
}
