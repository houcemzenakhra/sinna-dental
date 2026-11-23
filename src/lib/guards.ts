import "server-only";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema as s } from "@/lib/db";
import { UserError } from "@/lib/action";

/** Throws unless the patient exists AND belongs to the caller's clinic. */
export async function assertPatient(clinicId: string, patientId: string) {
  z.string().uuid("Identifiant invalide").parse(patientId);
  const [p] = await db.select({ id: s.patients.id }).from(s.patients)
    .where(and(eq(s.patients.id, patientId), eq(s.patients.clinicId, clinicId))).limit(1);
  if (!p) throw new UserError("Patient introuvable.");
}
