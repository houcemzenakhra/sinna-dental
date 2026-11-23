"use server";

import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { run, UserError } from "@/lib/action";
import { assertPatient } from "@/lib/guards";

const labSchema = z.object({
  patientId: z.string().uuid("Choisissez un patient"),
  lab: z.string().min(2, "Laboratoire requis").max(80),
  item: z.string().min(2, "Travail requis").max(80),
  tooth: z.string().max(20).optional(),
  shade: z.string().max(10).optional(),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  cost: z.coerce.number().int().min(0).max(5_000_000),
});

export async function createLabOrder(input: z.input<typeof labSchema>) {
  return run(async () => {
    const u = await requirePermission("lab.write");
    const d = labSchema.parse(input);
    await assertPatient(u.clinicId, d.patientId);
    await db.insert(s.labOrders).values({ ...d, tooth: d.tooth || null, shade: d.shade || null, dueDate: d.dueDate || null, clinicId: u.clinicId });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "lab.create", entity: "patient", entityId: d.patientId, details: `${d.item} → ${d.lab}` });
    return { ok: true, message: "Commande laboratoire créée" };
  });
}

const ORDER = ["to_send", "sent", "received", "fitted"] as const;
export async function advanceLabOrder(id: string) {
  return run(async () => {
    const u = await requirePermission("lab.write");
    z.string().uuid().parse(id);
    const [o] = await db.select().from(s.labOrders).where(and(eq(s.labOrders.id, id), eq(s.labOrders.clinicId, u.clinicId)));
    if (!o) throw new UserError("Commande introuvable");
    const next = ORDER[ORDER.indexOf(o.status) + 1];
    if (!next) throw new UserError("Déjà posée");
    await db.update(s.labOrders).set({ status: next }).where(eq(s.labOrders.id, id));
    await audit({ clinicId: u.clinicId, userId: u.id, action: `lab.${next}`, entity: "patient", entityId: o.patientId, details: o.item });
    return { ok: true, message: ({ to_send: "", sent: "Envoyée au laboratoire", received: "Reçue du laboratoire", fitted: "Posée en bouche" } as const)[next] };
  });
}
