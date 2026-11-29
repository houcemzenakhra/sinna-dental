"use server";

import { z } from "zod";
import { randomBytes, createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { db, schema as s } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { run } from "@/lib/action";
import { assertPatient } from "@/lib/guards";

/** Creates a 7-day, single-use link. Only the hash is stored, like session tokens. */
export async function createIntakeLink(patientId: string, lang: "fr" | "ar") {
  return run(async () => {
    const u = await requirePermission("patients.write");
    z.string().uuid().parse(patientId);
    z.enum(["fr", "ar"]).parse(lang);
    await assertPatient(u.clinicId, patientId);
    const token = randomBytes(24).toString("base64url");
    await db.update(s.intakeForms).set({ status: "expired" })
      .where(and(eq(s.intakeForms.clinicId, u.clinicId), eq(s.intakeForms.patientId, patientId), eq(s.intakeForms.status, "pending")));
    await db.insert(s.intakeForms).values({
      clinicId: u.clinicId, patientId, lang, tokenHash: createHash("sha256").update(token).digest("hex"),
      expiresAt: new Date(Date.now() + 7 * 86400_000), createdBy: u.id,
    });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "intake.link", entity: "patient", entityId: patientId });
    const h = await headers();
    const origin = process.env.APP_URL || `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
    revalidatePath(`/app/patients/${patientId}`);
    return { ok: true, message: "Lien du questionnaire créé (valable 7 jours)", data: { url: `${origin}/intake/${token}` } };
  });
}
