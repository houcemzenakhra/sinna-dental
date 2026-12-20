import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";

/** WhatsApp Business Cloud API (Meta). One Sinna app; each clinic connects its own phone number id. */
const VERSION = process.env.WHATSAPP_API_VERSION || "v27.0";

export const waConfigured = () => !!process.env.WHATSAPP_TOKEN;

export function verifySignature(rawBody: string, header: string | null) {
  const secret = process.env.WHATSAPP_APP_SECRET;
  if (!secret) return false;
  if (!header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  const a = Buffer.from(header.slice(7), "hex"), b = Buffer.from(expected, "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function sendWhatsAppText(phoneNumberId: string, to: string, body: string): Promise<{ id?: string; error?: string }> {
  const token = process.env.WHATSAPP_TOKEN;
  if (!token) return { error: "WHATSAPP_TOKEN manquant" };
  try {
    const res = await fetch(`https://graph.facebook.com/${VERSION}/${encodeURIComponent(phoneNumberId)}/messages`, {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({ messaging_product: "whatsapp", recipient_type: "individual", to, type: "text", text: { preview_url: true, body: body.slice(0, 4096) } }),
    });
    const j = await res.json().catch(() => ({}));
    if (!res.ok) return { error: j?.error?.message ?? `HTTP ${res.status}` };
    return { id: j?.messages?.[0]?.id };
  } catch (e) {
    return { error: (e as Error).message };
  }
}
