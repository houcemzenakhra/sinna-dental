"use server";

import { z } from "zod";
import bcrypt from "bcryptjs";
import { and, eq, gt, sql } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema } from "@/lib/db";
import { createSession } from "@/lib/auth/session";
import { audit, clientIp } from "@/lib/audit";
import { passwordSchema } from "@/lib/password";
import { DEFAULT_ACTS } from "@/lib/acts-template";

export const TRIAL_DAYS = 30;

const signupSchema = z.object({
  clinic: z.string().trim().min(2, "Nom du cabinet requis").max(120),
  city: z.string().trim().min(2, "Ville requise").max(60),
  phone: z.string().trim().regex(/^(\+213|0)[5-7]\d{8}$/, "Numéro mobile algérien invalide (ex. 0550 12 34 56)").or(z.literal("")),
  name: z.string().trim().min(3, "Votre nom complet").max(80),
  email: z.string().trim().toLowerCase().email("Adresse e-mail invalide").max(120),
  password: passwordSchema,
  terms: z.literal("on", { errorMap: () => ({ message: "Acceptez les conditions et la politique de confidentialité" }) }),
});

export type SignupState = { error?: string };

export async function signup(_: SignupState, fd: FormData): Promise<SignupState> {
  if (process.env.SIGNUP_ENABLED === "false") return { error: "Les inscriptions sont fermées pour le moment. Contactez-nous." };
  const raw = Object.fromEntries([...fd.entries()].map(([k, v]) => [k, typeof v === "string" ? v : ""]));
  raw.phone = (raw.phone ?? "").replace(/[\s.-]/g, "");
  const parsed = signupSchema.safeParse(raw);
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const d = parsed.data;
  const ip = await clientIp();

  // At most 3 new clinics per IP per day keeps scripted sign-ups out without bothering real users.
  const since = new Date(Date.now() - 24 * 3600_000);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(schema.auditLogs)
    .where(and(eq(schema.auditLogs.action, "clinic.signup"), eq(schema.auditLogs.ip, ip), gt(schema.auditLogs.createdAt, since)));
  if (n >= 3) return { error: "Trop d'inscriptions depuis ce réseau aujourd'hui. Contactez-nous." };

  const [exists] = await db.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, d.email)).limit(1);
  if (exists) return { error: "Un compte existe déjà avec cet e-mail. Connectez-vous ou utilisez « Mot de passe oublié »." };

  const hash = await bcrypt.hash(d.password, 12);
  const { clinicId, userId } = await db.transaction(async (tx) => {
    const [c] = await tx.insert(schema.clinics).values({
      name: d.clinic, city: d.city, phone: d.phone || null, email: d.email,
      plan: "trial", trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 86400_000), onboarded: false,
    }).returning({ id: schema.clinics.id });
    const [u] = await tx.insert(schema.users).values({ clinicId: c.id, name: d.name, email: d.email, passwordHash: hash, role: "owner", color: "#0a8379" })
      .returning({ id: schema.users.id });
    await tx.insert(schema.acts).values(DEFAULT_ACTS.map((a) => ({ ...a, clinicId: c.id })));
    return { clinicId: c.id, userId: u.id };
  });

  await audit({ clinicId, userId, action: "clinic.signup", details: `${d.clinic} · ${d.city}` });
  await createSession(userId, ip);
  redirect("/app/welcome");
}
