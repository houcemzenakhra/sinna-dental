"use server";

import { z } from "zod";
import bcrypt from "bcryptjs";
import { and, eq, gt, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/lib/db";
import { createSession, destroySession, getSession } from "@/lib/auth/session";
import { audit, clientIp } from "@/lib/audit";
import { clearPending2fa, readPending2fa, setPending2fa } from "@/lib/auth/pending";
import { verifyTotp } from "@/lib/totp";
import { sendMail, appUrl, mailLayout } from "@/lib/mail";
import { sha256, randomToken } from "@/lib/auth/session";
import { passwordSchema } from "@/lib/password";
import { isNull } from "drizzle-orm";

const MAX_FAILS = 5;
const LOCK_MINUTES = 15;
const IP_WINDOW_MIN = 15;
const IP_MAX = 20;
// Used when the email does not exist so the response time does not reveal which emails are registered.
const DUMMY_HASH = "$2b$12$myAR4dwLjbhUU7WwyEVxd.3A9E/ct5t3Fps1HNyWrGdlZDi.eonkS";

const schemaLogin = z.object({
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide").max(120),
  password: z.string().min(1, "Mot de passe requis").max(200),
});

export type LoginState = { error?: string };

export async function login(_: LoginState, fd: FormData): Promise<LoginState> {
  const parsed = schemaLogin.safeParse({ email: fd.get("email"), password: fd.get("password") });
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const { email, password } = parsed.data;
  const ip = await clientIp();

  const since = new Date(Date.now() - IP_WINDOW_MIN * 60_000);
  const [{ n }] = await db
    .select({ n: sql<number>`count(*)::int` })
    .from(schema.loginAttempts)
    .where(and(eq(schema.loginAttempts.ip, ip), eq(schema.loginAttempts.success, false), gt(schema.loginAttempts.createdAt, since)));
  if (n >= IP_MAX) return { error: "Trop de tentatives depuis cette connexion. Réessayez dans 15 minutes." };

  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, email)).limit(1);

  if (user?.lockedUntil && user.lockedUntil > new Date()) {
    await db.insert(schema.loginAttempts).values({ email, ip, success: false });
    const mins = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
    return { error: `Compte temporairement verrouillé. Réessayez dans ${mins} min.` };
  }

  const ok = await bcrypt.compare(password, user?.passwordHash ?? DUMMY_HASH);

  if (!user || !ok || !user.active) {
    await db.insert(schema.loginAttempts).values({ email, ip, success: false });
    if (user) {
      const fails = user.failedAttempts + 1;
      await db.update(schema.users).set({
        failedAttempts: fails,
        lockedUntil: fails >= MAX_FAILS ? new Date(Date.now() + LOCK_MINUTES * 60_000) : null,
      }).where(eq(schema.users.id, user.id));
      await audit({ clinicId: user.clinicId, userId: user.id, action: "auth.login_failed", details: `Échec ${fails}/${MAX_FAILS}` });
      if (fails >= MAX_FAILS) await audit({ clinicId: user.clinicId, userId: user.id, action: "auth.locked" });
    }
    return { error: user && !user.active ? "Ce compte est désactivé." : "E-mail ou mot de passe incorrect." };
  }

  await db.update(schema.users).set({ failedAttempts: 0, lockedUntil: null }).where(eq(schema.users.id, user.id));
  if (user.totpEnabled && user.totpSecret) {
    await setPending2fa(user.id);
    redirect("/login/2fa");
  }
  await db.update(schema.users).set({ lastLoginAt: new Date() }).where(eq(schema.users.id, user.id));
  await db.insert(schema.loginAttempts).values({ email, ip, success: true });
  await createSession(user.id, ip);
  await audit({ clinicId: user.clinicId, userId: user.id, action: "auth.login" });
  redirect("/app");
}

export async function logout() {
  const u = await getSession();
  if (u) await audit({ clinicId: u.clinicId, userId: u.id, action: "auth.logout" });
  await destroySession();
  redirect("/login");
}

export async function verifySecondFactor(_: LoginState, fd: FormData): Promise<LoginState> {
  const uid = await readPending2fa();
  if (!uid) return { error: "Délai dépassé. Recommencez la connexion." };
  const code = String(fd.get("code") ?? "");
  const ip = await clientIp();
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, uid)).limit(1);
  if (!user || !user.active || !user.totpSecret) return { error: "Compte indisponible." };
  const since = new Date(Date.now() - 10 * 60_000);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.loginAttempts)
    .where(and(eq(schema.loginAttempts.email, `2fa:${user.email}`), eq(schema.loginAttempts.success, false), gt(schema.loginAttempts.createdAt, since)));
  if (n >= 5) return { error: "Trop de codes erronés. Réessayez dans 10 minutes." };
  if (!verifyTotp(user.totpSecret, code)) {
    await db.insert(schema.loginAttempts).values({ email: `2fa:${user.email}`, ip, success: false });
    await audit({ clinicId: user.clinicId, userId: user.id, action: "auth.2fa_failed" });
    return { error: "Code incorrect." };
  }
  await clearPending2fa();
  await db.update(schema.users).set({ lastLoginAt: new Date() }).where(eq(schema.users.id, user.id));
  await db.insert(schema.loginAttempts).values({ email: user.email, ip, success: true });
  await createSession(user.id, ip);
  await audit({ clinicId: user.clinicId, userId: user.id, action: "auth.login", details: "avec double authentification" });
  redirect("/app");
}

export type ForgotState = { done?: boolean; error?: string };

export async function requestPasswordReset(_: ForgotState, fd: FormData): Promise<ForgotState> {
  const parsed = z.string().trim().toLowerCase().email("Adresse e-mail invalide").safeParse(fd.get("email"));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const ip = await clientIp();
  const since = new Date(Date.now() - 60 * 60_000);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.loginAttempts)
    .where(and(eq(schema.loginAttempts.ip, ip), eq(schema.loginAttempts.email, "reset-request"), gt(schema.loginAttempts.createdAt, since)));
  if (n >= 5) return { error: "Trop de demandes. Réessayez plus tard." };
  await db.insert(schema.loginAttempts).values({ email: "reset-request", ip, success: true });

  const [user] = await db.select().from(schema.users).where(eq(schema.users.email, parsed.data)).limit(1);
  // Same answer whether or not the account exists, so the form cannot be used to discover e-mails.
  if (user && user.active && !(process.env.DEMO_MODE === "true" && user.isDemo)) {
    const token = randomToken();
    await db.insert(schema.passwordResets).values({ userId: user.id, tokenHash: await sha256(token), expiresAt: new Date(Date.now() + 30 * 60_000) });
    const link = `${appUrl()}/reset?token=${token}`;
    await sendMail({
      to: user.email,
      subject: "Réinitialisation de votre mot de passe Sinna",
      text: `Bonjour ${user.name},\n\nPour choisir un nouveau mot de passe, ouvrez ce lien (valable 30 minutes) :\n${link}`,
      html: mailLayout("Nouveau mot de passe", `<p>Bonjour ${user.name.replace(/[<>&]/g, "")},</p><p>Pour choisir un nouveau mot de passe, cliquez sur le bouton ci-dessous. Le lien est valable 30 minutes.</p><p style="margin:24px 0"><a href="${link}" style="background:#0a8379;color:#fff;padding:12px 20px;border-radius:10px;text-decoration:none;font-weight:bold">Choisir un mot de passe</a></p>`),
    });
    await audit({ clinicId: user.clinicId, userId: user.id, action: "auth.reset_requested" });
  }
  return { done: true };
}

export type ResetState = { error?: string };

export async function resetPassword(_: ResetState, fd: FormData): Promise<ResetState> {
  const token = String(fd.get("token") ?? "");
  const pw = passwordSchema.safeParse(fd.get("password"));
  if (!pw.success) return { error: pw.error.issues[0]?.message };
  if (fd.get("password") !== fd.get("confirm")) return { error: "Les deux mots de passe ne correspondent pas." };
  if (!/^[A-Za-z0-9_-]{20,100}$/.test(token)) return { error: "Lien invalide." };
  const [r] = await db.select().from(schema.passwordResets)
    .where(and(eq(schema.passwordResets.tokenHash, await sha256(token)), isNull(schema.passwordResets.usedAt), gt(schema.passwordResets.expiresAt, new Date())))
    .limit(1);
  if (!r) return { error: "Ce lien a expiré ou a déjà été utilisé." };
  const [user] = await db.select().from(schema.users).where(eq(schema.users.id, r.userId));
  await db.update(schema.passwordResets).set({ usedAt: new Date() }).where(eq(schema.passwordResets.id, r.id));
  await db.update(schema.users).set({ passwordHash: await bcrypt.hash(pw.data, 12), failedAttempts: 0, lockedUntil: null }).where(eq(schema.users.id, r.userId));
  await db.update(schema.sessions).set({ revokedAt: new Date() }).where(and(eq(schema.sessions.userId, r.userId), isNull(schema.sessions.revokedAt)));
  await audit({ clinicId: user?.clinicId, userId: r.userId, action: "auth.password_reset" });
  redirect("/login?reset=1");
}
