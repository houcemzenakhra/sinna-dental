import "server-only";
import { headers } from "next/headers";
import { db, schema } from "@/lib/db";

export async function clientIp() {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || "unknown").slice(0, 64);
}

export async function audit(entry: {
  clinicId?: string | null;
  userId?: string | null;
  action: string;
  entity?: string;
  entityId?: string;
  details?: string;
}) {
  try {
    await db.insert(schema.auditLogs).values({
      clinicId: entry.clinicId ?? null,
      userId: entry.userId ?? null,
      action: entry.action,
      entity: entry.entity,
      entityId: entry.entityId,
      details: entry.details?.slice(0, 500),
      ip: await clientIp(),
    });
  } catch (e) {
    console.error("audit failed", e);
  }
}
