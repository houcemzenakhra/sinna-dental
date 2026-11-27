"use server";

import { z } from "zod";
import bcrypt from "bcryptjs";
import { and, eq, isNull, ne, sql } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { run, UserError } from "@/lib/action";
import { passwordSchema } from "@/lib/password";

const DEMO = process.env.DEMO_MODE === "true";
const roles = z.enum(["owner", "dentist", "assistant", "accountant"]);

async function targetUser(clinicId: string, id: string) {
  z.string().uuid().parse(id);
  const [t] = await db.select().from(s.users).where(and(eq(s.users.id, id), eq(s.users.clinicId, clinicId)));
  if (!t) throw new UserError("Utilisateur introuvable");
  return t;
}

function guardDemo(t: { isDemo: boolean }) {
  if (DEMO && t.isDemo) throw new UserError("Les comptes de démonstration ne peuvent pas être modifiés. Créez un nouvel utilisateur pour essayer.");
}

async function revokeAll(userId: string) {
  await db.update(s.sessions).set({ revokedAt: new Date() }).where(and(eq(s.sessions.userId, userId), isNull(s.sessions.revokedAt)));
}

const clinicSchema = z.object({
  name: z.string().min(2).max(120), address: z.string().max(200).optional(), city: z.string().max(80).optional(),
  phone: z.string().max(30).optional(), email: z.string().email().max(120).optional().or(z.literal("")), nif: z.string().max(30).optional(),
  workStart: z.string().regex(/^\d{2}:\d{2}$/), workEnd: z.string().regex(/^\d{2}:\d{2}$/),
});

export async function updateClinic(input: z.input<typeof clinicSchema>) {
  return run(async () => {
    const u = await requirePermission("settings.manage");
    const d = clinicSchema.parse(input);
    if (d.workStart >= d.workEnd) throw new UserError("L'heure de fermeture doit suivre l'ouverture.");
    await db.update(s.clinics).set({ ...d, email: d.email || null }).where(eq(s.clinics.id, u.clinicId));
    await audit({ clinicId: u.clinicId, userId: u.id, action: "clinic.update" });
    return { ok: true, message: "Cabinet mis à jour" };
  });
}

const newUser = z.object({
  name: z.string().min(2, "Nom requis").max(80),
  email: z.string().trim().toLowerCase().email("E-mail invalide").max(120),
  role: roles,
  password: passwordSchema,
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/).default("#0fa394"),
});

export async function createUser(input: z.input<typeof newUser>) {
  return run(async () => {
    const u = await requirePermission("users.manage");
    const d = newUser.parse(input);
    const [exists] = await db.select({ id: s.users.id }).from(s.users).where(eq(s.users.email, d.email));
    if (exists) throw new UserError("Cet e-mail est déjà utilisé.");
    await db.insert(s.users).values({
      clinicId: u.clinicId, name: d.name, email: d.email, role: d.role, color: d.color, passwordHash: await bcrypt.hash(d.password, 12),
    });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "user.create", details: `${d.email} (${d.role})` });
    return { ok: true, message: "Utilisateur créé" };
  });
}

export async function setUserRole(id: string, role: z.infer<typeof roles>) {
  return run(async () => {
    const u = await requirePermission("users.manage");
    const r = roles.parse(role);
    const t = await targetUser(u.clinicId, id);
    if (t.id === u.id) throw new UserError("Vous ne pouvez pas changer votre propre rôle.");
    guardDemo(t);
    if (t.role === "owner" && r !== "owner") {
      const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.users)
        .where(and(eq(s.users.clinicId, u.clinicId), eq(s.users.role, "owner"), eq(s.users.active, true), ne(s.users.id, t.id)));
      if (n === 0) throw new UserError("Le cabinet doit garder au moins un titulaire.");
    }
    await db.update(s.users).set({ role: r }).where(eq(s.users.id, t.id));
    await revokeAll(t.id); // new permissions apply from the next login
    await audit({ clinicId: u.clinicId, userId: u.id, action: "user.role", details: `${t.email}: ${t.role} → ${r}` });
    return { ok: true, message: "Rôle modifié · sessions de l'utilisateur fermées" };
  });
}

export async function setUserActive(id: string, active: boolean) {
  return run(async () => {
    const u = await requirePermission("users.manage");
    const t = await targetUser(u.clinicId, id);
    if (t.id === u.id) throw new UserError("Vous ne pouvez pas désactiver votre propre compte.");
    guardDemo(t);
    await db.update(s.users).set({ active, failedAttempts: 0, lockedUntil: null }).where(eq(s.users.id, t.id));
    if (!active) await revokeAll(t.id);
    await audit({ clinicId: u.clinicId, userId: u.id, action: active ? "user.enable" : "user.disable", details: t.email });
    return { ok: true, message: active ? "Compte réactivé" : "Compte désactivé et déconnecté" };
  });
}

export async function resetUserPassword(id: string, password: string) {
  return run(async () => {
    const u = await requirePermission("users.manage");
    const t = await targetUser(u.clinicId, id);
    guardDemo(t);
    const pw = passwordSchema.parse(password);
    await db.update(s.users).set({ passwordHash: await bcrypt.hash(pw, 12), failedAttempts: 0, lockedUntil: null }).where(eq(s.users.id, t.id));
    await revokeAll(t.id);
    await audit({ clinicId: u.clinicId, userId: u.id, action: "user.password_reset", details: t.email });
    return { ok: true, message: "Mot de passe réinitialisé" };
  });
}

export async function forceLogout(id: string) {
  return run(async () => {
    const u = await requirePermission("users.manage");
    const t = await targetUser(u.clinicId, id);
    await revokeAll(t.id);
    await audit({ clinicId: u.clinicId, userId: u.id, action: "user.force_logout", details: t.email });
    return { ok: true, message: "Toutes les sessions ont été fermées" };
  });
}

const actSchema = z.object({
  id: z.string().uuid().optional().or(z.literal("")),
  code: z.string().min(1).max(12).transform((v) => v.toUpperCase()),
  name: z.string().min(2).max(120),
  category: z.string().min(2).max(40),
  price: z.coerce.number().int().min(0).max(10_000_000),
});

export async function saveAct(input: z.input<typeof actSchema>) {
  return run(async () => {
    const u = await requirePermission("settings.manage");
    const d = actSchema.parse(input);
    if (d.id) {
      const [r] = await db.update(s.acts).set({ code: d.code, name: d.name, category: d.category, price: d.price })
        .where(and(eq(s.acts.id, d.id), eq(s.acts.clinicId, u.clinicId))).returning();
      if (!r) throw new UserError("Acte introuvable");
    } else {
      await db.insert(s.acts).values({ clinicId: u.clinicId, code: d.code, name: d.name, category: d.category, price: d.price });
    }
    await audit({ clinicId: u.clinicId, userId: u.id, action: d.id ? "act.update" : "act.create", details: `${d.code} ${d.price} DA` });
    return { ok: true, message: "Tarif enregistré" };
  });
}

export async function toggleAct(id: string, active: boolean) {
  return run(async () => {
    const u = await requirePermission("settings.manage");
    z.string().uuid().parse(id);
    await db.update(s.acts).set({ active }).where(and(eq(s.acts.id, id), eq(s.acts.clinicId, u.clinicId)));
    await audit({ clinicId: u.clinicId, userId: u.id, action: active ? "act.enable" : "act.disable" });
    return { ok: true, message: active ? "Acte réactivé" : "Acte retiré du catalogue" };
  });
}

/** Owner recovery path when a team member loses their phone. */
export async function resetUserTotp(id: string) {
  return run(async () => {
    const u = await requirePermission("users.manage");
    const t = await targetUser(u.clinicId, id);
    await db.update(s.users).set({ totpEnabled: false, totpSecret: null }).where(eq(s.users.id, t.id));
    await revokeAll(t.id);
    await audit({ clinicId: u.clinicId, userId: u.id, action: "user.2fa_reset", details: t.email });
    return { ok: true, message: "Double authentification retirée · l'utilisateur pourra la réactiver" };
  });
}

/** Share of the fees an associate dentist keeps (rétrocession), used by the Rétrocessions report. */
export async function setUserCommission(id: string, pct: number) {
  return run(async () => {
    const u = await requirePermission("users.manage");
    const t = await targetUser(u.clinicId, id);
    const v = z.coerce.number().int().min(0, "Entre 0 et 100").max(100, "Entre 0 et 100").parse(pct);
    await db.update(s.users).set({ commissionPct: v }).where(eq(s.users.id, t.id));
    await audit({ clinicId: u.clinicId, userId: u.id, action: "user.commission", details: `${t.email} → ${v} %` });
    return { ok: true, message: `Rétrocession fixée à ${v} %` };
  });
}
