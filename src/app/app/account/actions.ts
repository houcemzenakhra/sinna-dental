"use server";

import { z } from "zod";
import bcrypt from "bcryptjs";
import { and, eq, isNull, ne } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { run, UserError } from "@/lib/action";
import { passwordSchema } from "@/lib/password";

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
