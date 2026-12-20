import { asc, desc, eq, inArray } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { can } from "@/lib/auth/rbac";
import { db, schema as s } from "@/lib/db";
import { waConfigured } from "@/lib/whatsapp";
import { WhatsAppView } from "./whatsapp-view";

export const metadata = { title: "Assistant WhatsApp" };

export default async function WhatsAppPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const u = await requirePage("booking.manage");
  const { c: selected } = await searchParams;
  const [[clinic], convs] = await Promise.all([
    db.select().from(s.clinics).where(eq(s.clinics.id, u.clinicId)),
    db.select().from(s.waConversations).where(eq(s.waConversations.clinicId, u.clinicId)).orderBy(desc(s.waConversations.lastMessageAt)).limit(60),
  ]);
  const ids = convs.map((c) => c.id);
  const msgs = ids.length ? await db.select().from(s.waMessages).where(inArray(s.waMessages.conversationId, ids)).orderBy(asc(s.waMessages.createdAt)) : [];
  return (
    <WhatsAppView
      selected={selected ?? convs[0]?.id ?? null}
      connected={waConfigured() && !!clinic.waPhoneNumberId}
      canSettings={can(u.role, "settings.manage")}
      settings={{ enabled: clinic.assistantEnabled, phoneNumberId: clinic.waPhoneNumberId ?? "", instructions: clinic.assistantInstructions ?? "", ai: clinic.aiEnabled }}
      webhookUrl={`${process.env.APP_URL ?? ""}/api/whatsapp/webhook`}
      conversations={convs.map((c) => ({
        id: c.id, phone: c.phone, name: c.name, status: c.status, unread: c.unread, simulated: c.simulated, patientId: c.patientId, lastMessageAt: c.lastMessageAt.toISOString(),
        messages: msgs.filter((m) => m.conversationId === c.id).map((m) => ({ id: m.id, author: m.author, body: m.body, action: m.action, error: m.sendError, at: m.createdAt.toISOString() })),
      }))}
    />
  );
}
