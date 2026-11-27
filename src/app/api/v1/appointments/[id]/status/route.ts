import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { api, notFound } from "@/lib/api-auth";
import { db, schema as s } from "@/lib/db";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

const body = z.object({ status: z.enum(["booked", "confirmed", "arrived", "in_chair", "done", "no_show", "cancelled"]) });

/** Moves an appointment through the waiting-room workflow (same rules as the web agenda). */
export const POST = api("agenda.write", async (u, req, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) throw notFound();
  const { status } = body.parse(await req.json().catch(() => ({})));
  const [row] = await db.update(s.appointments).set({ status, ...(status === "arrived" ? { arrivedAt: new Date() } : {}) })
    .where(and(eq(s.appointments.id, id), eq(s.appointments.clinicId, u.clinicId))).returning({ id: s.appointments.id, status: s.appointments.status });
  if (!row) throw notFound();
  await audit({ clinicId: u.clinicId, userId: u.id, action: "appointment.status", entity: "appointment", entityId: id, details: `${status} (API)` });
  return row;
});
