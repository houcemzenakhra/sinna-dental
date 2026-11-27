"use server";

import { z } from "zod";
import bcrypt from "bcryptjs";
import { and, eq, isNull, ne } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { run, UserError } from "@/lib/action";
import { passwordSchema } from "@/lib/password";
import QRCode from "qrcode";
import { newTotpSecret, totpUri, verifyTotp } from "@/lib/totp";

export async function changePassword(current: string, next: string) {
  return run(async () => {
    const u = await getSession();
    if (!u) throw new Error("Session expirée, veuillez vous reconnecter.");
    if (process.env.DEMO_MODE === "true" && u.isDemo) throw new UserError("Le mot de passe des comptes de démonstration est fixe.");
    const pw = passwordSchema.parse(next);
    const [row] = await db.select({ h: s.users.passwordHash }).from(s.users).where(eq(s.users.id, u.id));
    if (!row || !(await bcrypt.compare(z.string().max(200).parse(current), row.h))) throw new UserError("Mot de passe actuel incorrect.");
    if (await bcrypt.compare(pw, row.h)) throw new UserError("Choisissez un mot de passe différent de l'actuel.");
    await db.update(s.users).set({ passwordHash: await bcrypt.hash(pw, 12) }).where(eq(s.users.id, u.id));
    await db.update(s.sessions).set({ revokedAt: new Date() })
      .where(and(eq(s.sessions.userId, u.id), ne(s.sessions.id, u.sessionId), isNull(s.sessions.revokedAt)));
    await audit({ clinicId: u.clinicId, userId: u.id, action: "auth.password_change" });
    return { ok: true, message: "Mot de passe modifié · autres appareils déconnectés" };
  });
}

export async function revokeSession(id: string) {
  return run(async () => {
    const u = await getSession();
    if (!u) throw new Error("Session expirée, veuillez vous reconnecter.");
    z.string().uuid().parse(id);
    if (id === u.sessionId) throw new UserError("Utilisez « Déconnexion » pour fermer la session actuelle.");
    await db.update(s.sessions).set({ revokedAt: new Date() }).where(and(eq(s.sessions.id, id), eq(s.sessions.userId, u.id)));
    await audit({ clinicId: u.clinicId, userId: u.id, action: "auth.session_revoke" });
    return { ok: true, message: "Appareil déconnecté" };
  });
}

function demoGuard(u: { isDemo: boolean }) {
  if (process.env.DEMO_MODE === "true" && u.isDemo) throw new UserError("La double authentification est désactivée sur les comptes de démonstration.");
}

/** Step 1: create a secret (not yet active) and return the QR code to scan. */
export async function startTotp() {
  return run(async () => {
    const u = await getSession();
    if (!u) throw new Error("Session expirée, veuillez vous reconnecter.");
    demoGuard(u);
    if (u.totpEnabled) throw new UserError("La double authentification est déjà active.");
    const secret = newTotpSecret();
    await db.update(s.users).set({ totpSecret: secret, totpEnabled: false }).where(eq(s.users.id, u.id));
    const uri = totpUri(secret, u.email);
    const qr = await QRCode.toDataURL(uri, { margin: 1, width: 220, color: { dark: "#06302d", light: "#ffffff" } });
    return { ok: true, message: "Scannez le QR code puis saisissez le code", data: { qr, secret } };
  });
}

/** Step 2: the first valid code proves the phone holds the secret, then 2FA turns on. */
export async function confirmTotp(code: string) {
  return run(async () => {
    const u = await getSession();
    if (!u) throw new Error("Session expirée, veuillez vous reconnecter.");
    demoGuard(u);
    const [row] = await db.select({ secret: s.users.totpSecret }).from(s.users).where(eq(s.users.id, u.id));
    if (!row?.secret) throw new UserError("Recommencez l'activation.");
    if (!verifyTotp(row.secret, code)) throw new UserError("Code incorrect. Vérifiez l'heure de votre téléphone.");
    await db.update(s.users).set({ totpEnabled: true }).where(eq(s.users.id, u.id));
    await audit({ clinicId: u.clinicId, userId: u.id, action: "auth.2fa_enabled" });
    return { ok: true, message: "Double authentification activée" };
  });
}

export async function disableTotp(password: string, code: string) {
  return run(async () => {
    const u = await getSession();
    if (!u) throw new Error("Session expirée, veuillez vous reconnecter.");
    const [row] = await db.select({ h: s.users.passwordHash, secret: s.users.totpSecret }).from(s.users).where(eq(s.users.id, u.id));
    if (!row || !(await bcrypt.compare(z.string().max(200).parse(password), row.h))) throw new UserError("Mot de passe incorrect.");
    if (!row.secret || !verifyTotp(row.secret, code)) throw new UserError("Code incorrect.");
    await db.update(s.users).set({ totpEnabled: false, totpSecret: null }).where(eq(s.users.id, u.id));
    await audit({ clinicId: u.clinicId, userId: u.id, action: "auth.2fa_disabled" });
    return { ok: true, message: "Double authentification désactivée" };
  });
}
