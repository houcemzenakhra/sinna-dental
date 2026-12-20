"use server";

import { z } from "zod";
import { randomBytes } from "node:crypto";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { db, schema as s } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { run, UserError } from "@/lib/action";
import { assertPatient } from "@/lib/guards";
import { hashToken } from "@/lib/portal";
import { seal } from "@/lib/secret-box";

/** One active link per patient: making a new one revokes the previous. */
export async function createPortalLink(patientId: string) {
  return run(async () => {
    const u = await requirePermission("patients.write");
    z.string().uuid().parse(patientId);
    await assertPatient(u.clinicId, patientId);
    const token = randomBytes(30).toString("base64url");
    await db.update(s.portalLinks).set({ revokedAt: new Date() })
      .where(and(eq(s.portalLinks.clinicId, u.clinicId), eq(s.portalLinks.patientId, patientId), isNull(s.portalLinks.revokedAt)));
    await db.insert(s.portalLinks).values({ clinicId: u.clinicId, patientId, tokenHash: hashToken(token), createdBy: u.id });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "portal.link", entity: "patient", entityId: patientId });
    const h = await headers();
    const origin = process.env.APP_URL || `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
    revalidatePath(`/app/patients/${patientId}`);
    return { ok: true, message: "Lien de l'espace patient créé", data: { url: `${origin}/p/${token}` } };
  });
}

export async function revokePortal(patientId: string) {
  return run(async () => {
    const u = await requirePermission("patients.write");
    z.string().uuid().parse(patientId);
    const r = await db.update(s.portalLinks).set({ revokedAt: new Date() })
      .where(and(eq(s.portalLinks.clinicId, u.clinicId), eq(s.portalLinks.patientId, patientId), isNull(s.portalLinks.revokedAt))).returning({ id: s.portalLinks.id });
    if (!r.length) throw new UserError("Aucun accès actif");
    await audit({ clinicId: u.clinicId, userId: u.id, action: "portal.revoke", entity: "patient", entityId: patientId });
    revalidatePath(`/app/patients/${patientId}`);
    return { ok: true, message: "Accès à l'espace patient révoqué" };
  });
}

const paySchema = z.object({ key: z.string().trim().max(200).optional().default(""), mode: z.enum(["test", "live"]), clear: z.boolean().default(false) });

/** The clinic's own Chargily key: patients' online payments go straight to the clinic, never to Sinna. */
export async function savePaymentSettings(input: z.input<typeof paySchema>) {
  return run(async () => {
    const u = await requirePermission("settings.manage");
    const d = paySchema.parse(input);
    if (d.key && !/^(test|live)_sk_[A-Za-z0-9]{10,}$/.test(d.key)) throw new UserError("Clé secrète Chargily invalide (elle commence par test_sk_ ou live_sk_)");
    if (d.key && !d.key.startsWith(`${d.mode}_`)) throw new UserError(`Cette clé ne correspond pas au mode ${d.mode === "live" ? "réel" : "test"}`);
    await db.update(s.clinics).set({ chargilyMode: d.mode, ...(d.clear ? { chargilyKeyEnc: null } : d.key ? { chargilyKeyEnc: seal(d.key) } : {}) }).where(eq(s.clinics.id, u.clinicId));
    await audit({ clinicId: u.clinicId, userId: u.id, action: "settings.payments", details: d.clear ? "clé supprimée" : d.key ? `clé ${d.mode} enregistrée` : `mode ${d.mode}` });
    revalidatePath("/app/settings");
    return { ok: true, message: d.clear ? "Paiement en ligne désactivé" : "Paiement en ligne enregistré" };
  });
}
