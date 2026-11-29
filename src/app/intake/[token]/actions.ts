"use server";

import { createHash } from "node:crypto";
import { z } from "zod";
import { and, eq, gt } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { audit } from "@/lib/audit";
import { TEXT_FIELDS, YES_NO, mergeAnswers } from "@/lib/intake";

const answersSchema = z.object(Object.fromEntries([
  ...YES_NO.map((q) => [q.key, z.boolean().optional()]),
  ...TEXT_FIELDS.map((f) => [f.key, z.string().max(300).optional()]),
])).strict();

const schema = z.object({
  token: z.string().regex(/^[A-Za-z0-9_-]{20,64}$/),
  answers: answersSchema,
  signedName: z.string().trim().min(3, "Nom du signataire requis").max(80),
  signature: z.string().max(150_000, "Signature trop lourde").regex(/^data:image\/png;base64,[A-Za-z0-9+/=]+$/, "Signature invalide"),
  consent: z.literal(true, { errorMap: () => ({ message: "Consentement requis" }) }),
});

export async function submitIntake(input: z.input<typeof schema>): Promise<{ ok: boolean; error?: string }> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message };
  const d = parsed.data;
  const hash = createHash("sha256").update(d.token).digest("hex");
  return db.transaction(async (tx) => {
    // Claim the form atomically so a double tap cannot submit twice.
    const [f] = await tx.update(s.intakeForms).set({ status: "submitted", answers: d.answers as Record<string, string | boolean>, signature: d.signature,
      signedName: d.signedName, submittedAt: new Date() })
      .where(and(eq(s.intakeForms.tokenHash, hash), eq(s.intakeForms.status, "pending"), gt(s.intakeForms.expiresAt, new Date())))
      .returning({ id: s.intakeForms.id, clinicId: s.intakeForms.clinicId, patientId: s.intakeForms.patientId });
    if (!f) return { ok: false, error: "Ce lien a expiré ou a déjà été utilisé." };
    const [p] = await tx.select().from(s.patients).where(eq(s.patients.id, f.patientId));
    const merged = mergeAnswers(d.answers as Record<string, string | boolean>, p);
    await tx.update(s.patients).set({ ...merged, consentAt: p.consentAt ?? new Date() }).where(eq(s.patients.id, p.id));
    await audit({ clinicId: f.clinicId, userId: null, action: "intake.submit", entity: "patient", entityId: p.id, details: `Signé par ${d.signedName}` });
    return { ok: true };
  });
}
