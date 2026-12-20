import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { verifySignature } from "@/lib/whatsapp";
import { handleIncoming, recordIncoming } from "@/lib/assistant";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/** Meta's subscription handshake. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const token = process.env.WHATSAPP_VERIFY_TOKEN;
  if (token && u.searchParams.get("hub.mode") === "subscribe" && u.searchParams.get("hub.verify_token") === token)
    return new NextResponse(u.searchParams.get("hub.challenge") ?? "", { status: 200 });
  return new NextResponse("forbidden", { status: 403 });
}

type WaPayload = { entry?: { changes?: { value?: {
  metadata?: { phone_number_id?: string };
  contacts?: { wa_id?: string; profile?: { name?: string } }[];
  messages?: { id: string; from: string; type: string; text?: { body?: string }; button?: { text?: string }; interactive?: { button_reply?: { title?: string } } }[];
} }[] }[] };

export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifySignature(raw, req.headers.get("x-hub-signature-256"))) return new NextResponse("bad signature", { status: 401 });
  let body: WaPayload;
  try { body = JSON.parse(raw); } catch { return new NextResponse("bad json", { status: 400 }); }
  const oidc = req.headers.get("x-vercel-oidc-token");
  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      const v = change.value;
      const pnid = v?.metadata?.phone_number_id;
      if (!pnid || !v?.messages?.length) continue; // status callbacks etc.
      const [clinic] = await db.select({ id: s.clinics.id, on: s.clinics.assistantEnabled }).from(s.clinics).where(eq(s.clinics.waPhoneNumberId, pnid));
      if (!clinic) continue;
      for (const m of v.messages) {
        const text = m.text?.body ?? m.button?.text ?? m.interactive?.button_reply?.title;
        if (!text || !/^\d{6,15}$/.test(m.from)) continue;
        const name = v.contacts?.find((c) => c.wa_id === m.from)?.profile?.name ?? null;
        const conv = await recordIncoming(clinic.id, m.from, name, text, m.id);
        if (conv && clinic.on && conv.status === "bot") {
          try { await handleIncoming(clinic.id, conv.id, text, oidc); } catch (e) { console.error("whatsapp handle", e); }
        }
      }
    }
  }
  return NextResponse.json({ ok: true });
}
