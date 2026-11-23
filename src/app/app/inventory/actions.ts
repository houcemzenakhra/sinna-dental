"use server";

import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { run, UserError } from "@/lib/action";

const itemSchema = z.object({
  name: z.string().min(2, "Nom requis").max(80),
  category: z.string().min(2).max(40),
  unit: z.string().min(1).max(30),
  quantity: z.coerce.number().int().min(0).max(100000),
  minQuantity: z.coerce.number().int().min(0).max(100000),
  unitPrice: z.coerce.number().int().min(0).max(10_000_000),
  supplier: z.string().max(80).optional(),
});

export async function addItem(input: z.input<typeof itemSchema>) {
  return run(async () => {
    const u = await requirePermission("inventory.write");
    const d = itemSchema.parse(input);
    await db.insert(s.inventory).values({ ...d, supplier: d.supplier || null, clinicId: u.clinicId });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "inventory.add", details: d.name });
    return { ok: true, message: "Article ajouté" };
  });
}

export async function adjustStock(id: string, delta: number) {
  return run(async () => {
    const u = await requirePermission("inventory.write");
    z.string().uuid().parse(id);
    const dlt = z.number().int().min(-1000).max(1000).parse(delta);
    const [r] = await db.update(s.inventory).set({ quantity: sql`GREATEST(0, ${s.inventory.quantity} + ${dlt})` })
      .where(and(eq(s.inventory.id, id), eq(s.inventory.clinicId, u.clinicId))).returning();
    if (!r) throw new UserError("Article introuvable");
    await audit({ clinicId: u.clinicId, userId: u.id, action: "inventory.adjust", details: `${r.name} ${dlt > 0 ? "+" : ""}${dlt} → ${r.quantity}` });
    return { ok: true, message: `${r.name} : ${r.quantity} en stock` };
  });
}
