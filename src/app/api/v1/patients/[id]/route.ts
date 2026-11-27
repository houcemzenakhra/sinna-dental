import { and, desc, eq } from "drizzle-orm";
import { api, notFound } from "@/lib/api-auth";
import { can } from "@/lib/auth/rbac";
import { db, schema as s } from "@/lib/db";
import { getPatient } from "@/lib/queries";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

export const GET = api("patients.read", async (u, _req, ctx: { params: Promise<{ id: string }> }) => {
  const { id } = await ctx.params;
  const p = await getPatient(u.clinicId, id);
  if (!p) throw notFound();
  const medical = can(u.role, "medical.read");
  const clinical = can(u.role, "clinical.read");
  const teeth = clinical ? await db.select({ tooth: s.toothRecords.tooth, surfaces: s.toothRecords.surfaces, condition: s.toothRecords.condition, note: s.toothRecords.note, createdAt: s.toothRecords.createdAt })
    .from(s.toothRecords).where(and(eq(s.toothRecords.clinicId, u.clinicId), eq(s.toothRecords.patientId, p.id))).orderBy(desc(s.toothRecords.createdAt)) : undefined;
  await audit({ clinicId: u.clinicId, userId: u.id, action: "patient.view", entity: "patient", entityId: p.id, details: "API" });
  const { allergies, conditions, medications, bloodGroup, ...base } = p;
  return { ...base, ...(medical ? { allergies, conditions, medications, bloodGroup } : {}), ...(teeth ? { chart: teeth } : {}) };
});
