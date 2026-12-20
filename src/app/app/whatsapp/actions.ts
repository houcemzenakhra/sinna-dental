"use server";

import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { db, schema as s } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { run, UserError } from "@/lib/action";
import { handleIncoming, recordIncoming } from "@/lib/assistant";
import { sendWhatsAppText, waConfigured } from "@/lib/whatsapp";

async function conv(clinicId: string, id: string) {
  z.string().uuid().parse(id);
  const [c] = await db.select().from(s.waConversations).where(and(eq(s.waConversations.id, id), eq(s.waConversations.clinicId, clinicId)));
  if (!c) throw new UserError("Conversation introuvable");
  return c;
}

/** Staff reply. Sent through the API when connected; otherwise returned as a wa.me link to send by hand. */
export async function staffReply(id: string, text: string) {
  return run(async () => {
    const u = await requirePermission("booking.manage");
    const c = await conv(u.clinicId, id);
    const body = z.string().trim().min(1, "Message vide").max(4000).parse(text);
    const [clinic] = await db.select({ pnid: s.clinics.waPhoneNumberId }).from(s.clinics).where(eq(s.clinics.id, u.clinicId));
    let error: string | null = null, waId: string | undefined;
    const viaApi = !c.simulated && !!clinic.pnid && waConfigured();
    if (viaApi) { const r = await sendWhatsAppText(clinic.pnid!, c.phone, body); error = r.error ?? null; waId = r.id; }
    await db.insert(s.waMessages).values({ clinicId: u.clinicId, conversationId: c.id, direction: "out", author: "staff", body, waMessageId: waId ?? null, sendError: error });
    await db.update(s.waConversations).set({ status: "human", unread: 0, lastMessageAt: new Date() }).where(eq(s.waConversations.id, c.id));
    await audit({ clinicId: u.clinicId, userId: u.id, action: "whatsapp.reply", details: c.phone });
    revalidatePath("/app/whatsapp");
    if (error) throw new UserError(`WhatsApp a refusé l'envoi : ${error}`);
    return { ok: true, message: viaApi ? "Message envoyé" : "Message enregistré", data: { manual: !viaApi && !c.simulated, phone: c.phone } };
  });
}

export async function setConversationStatus(id: string, status: "bot" | "human" | "closed") {
  return run(async () => {
    const u = await requirePermission("booking.manage");
    const c = await conv(u.clinicId, id);
    z.enum(["bot", "human", "closed"]).parse(status);
    await db.update(s.waConversations).set({ status, unread: 0 }).where(eq(s.waConversations.id, c.id));
    revalidatePath("/app/whatsapp");
    return { ok: true, message: status === "bot" ? "L'assistant reprend la conversation" : status === "human" ? "Vous avez la main" : "Conversation archivée" };
  });
}

export async function markRead(id: string) {
  return run(async () => {
    const u = await requirePermission("booking.manage");
    const c = await conv(u.clinicId, id);
    await db.update(s.waConversations).set({ unread: 0 }).where(eq(s.waConversations.id, c.id));
    return { ok: true };
  });
}

/** The built-in simulator: talk to the assistant as a patient would, nothing is sent to WhatsApp. */
export async function simulate(phone: string, text: string) {
  return run(async () => {
    const u = await requirePermission("booking.manage");
    const digits = z.string().regex(/^0[5-7]\d{8}$/, "Numéro mobile algérien (ex. 0550123456)").parse(phone.replace(/\s/g, ""));
    const body = z.string().trim().min(1).max(1000).parse(text);
    const c = await recordIncoming(u.clinicId, "213" + digits.slice(1), "Test", body, null, true);
    if (!c) throw new UserError("Message en double");
    const r = c.status === "bot" ? await handleIncoming(u.clinicId, c.id, body, (await headers()).get("x-vercel-oidc-token")) : null;
    revalidatePath("/app/whatsapp");
    return { ok: true, id: c.id, message: r ? "Réponse de l'assistant reçue" : "Conversation gérée par l'équipe : pas de réponse automatique" };
  });
}

const settingsSchema = z.object({
  enabled: z.boolean(),
  phoneNumberId: z.string().trim().regex(/^\d{6,20}$|^$/, "Identifiant numérique fourni par Meta").optional().default(""),
  instructions: z.string().trim().max(2000).optional().default(""),
});

export async function saveAssistantSettings(input: z.input<typeof settingsSchema>) {
  return run(async () => {
    const u = await requirePermission("settings.manage");
    const d = settingsSchema.parse(input);
    await db.update(s.clinics).set({ assistantEnabled: d.enabled, waPhoneNumberId: d.phoneNumberId || null, assistantInstructions: d.instructions || null })
      .where(eq(s.clinics.id, u.clinicId)).catch((e) => { if (String(e).includes("unique")) throw new UserError("Ce numéro WhatsApp est déjà relié à un autre cabinet"); throw e; });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "settings.assistant", details: d.enabled ? "activé" : "désactivé" });
    revalidatePath("/app/whatsapp");
    return { ok: true, message: d.enabled ? "Assistant WhatsApp activé" : "Assistant WhatsApp désactivé" };
  });
}
