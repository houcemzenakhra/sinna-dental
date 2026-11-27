"use server";

import { z } from "zod";
import { eq, sql } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { run, UserError } from "@/lib/action";
import { can } from "@/lib/auth/rbac";
import { MAX_IMPORT_ROWS, dedupeKey } from "@/lib/import";

const n = (max: number) => z.string().max(max).nullable();
const rowSchema = z.object({
  firstName: z.string().min(1).max(60), lastName: z.string().min(1).max(60), sex: z.enum(["F", "M"]),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable(), phone: z.string().regex(/^\d{9,13}$/).nullable(),
  email: z.string().email().max(120).nullable(), address: n(200), city: n(80), allergies: n(300), conditions: n(300), notes: n(1000),
});

export async function importPatients(rows: unknown[]) {
  return run(async () => {
    const u = await requirePermission("patients.write");
    if (!Array.isArray(rows) || rows.length === 0) throw new UserError("Aucune ligne à importer");
    if (rows.length > MAX_IMPORT_ROWS) throw new UserError(`${MAX_IMPORT_ROWS} lignes maximum par import. Découpez le fichier.`);
    const data = z.array(rowSchema).parse(rows);
    const medical = can(u.role, "medical.read");

    const existing = await db.select({ firstName: s.patients.firstName, lastName: s.patients.lastName, phone: s.patients.phone, birthDate: s.patients.birthDate })
      .from(s.patients).where(eq(s.patients.clinicId, u.clinicId));
    const seen = new Set(existing.map(dedupeKey));
    const fresh = data.filter((r) => { const k = dedupeKey(r); if (seen.has(k)) return false; seen.add(k); return true; });
    const skipped = data.length - fresh.length;
    if (!fresh.length) return { ok: true, message: `Aucun nouveau patient : les ${skipped} lignes existent déjà.`, data: { created: 0, skipped } };

    await db.transaction(async (tx) => {
      // Serialise file numbers for this clinic during the import.
      await tx.execute(sql`SELECT pg_advisory_xact_lock(hashtext(${u.clinicId}))`);
      const [{ next }] = await tx.select({ next: sql<number>`COALESCE(MAX(${s.patients.fileNo}), 1000) + 1` }).from(s.patients).where(eq(s.patients.clinicId, u.clinicId));
      for (let i = 0; i < fresh.length; i += 500) {
        await tx.insert(s.patients).values(fresh.slice(i, i + 500).map((r, j) => ({
          ...r, ...(medical ? {} : { allergies: null, conditions: null }), clinicId: u.clinicId, fileNo: Number(next) + i + j,
        })));
      }
    });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "patient.import", details: `${fresh.length} créés, ${skipped} doublons ignorés` });
    return { ok: true, message: `${fresh.length} patients importés${skipped ? ` · ${skipped} doublons ignorés` : ""}`, data: { created: fresh.length, skipped } };
  });
}
