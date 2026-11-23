"use server";

import { z } from "zod";
import bcrypt from "bcryptjs";
import { and, eq, gt, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/lib/db";
import { createSession, destroySession, getSession } from "@/lib/auth/session";
import { audit, clientIp } from "@/lib/audit";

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

  await db.update(schema.users).set({ failedAttempts: 0, lockedUntil: null, lastLoginAt: new Date() }).where(eq(schema.users.id, user.id));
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
