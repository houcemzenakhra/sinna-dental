"use server";

import { z } from "zod";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { db, schema as s } from "@/lib/db";
import { audit } from "@/lib/audit";
import { MAX_ATTEMPTS, checkIdentity, findLink, openSession, sessionFor } from "@/lib/portal";
import { canCancelOnline } from "@/lib/portal-rules";
import { createCheckout } from "@/lib/chargily";
import { open } from "@/lib/secret-box";

type R = { ok: boolean; error?: string; url?: string };

export async function verifyIdentity(token: string, answer: string): Promise<R> {
  const link = await findLink(token);
  if (!link) return { ok: false, error: "Lien invalide ou révoqué. Demandez un nouveau lien au cabinet." };
  if (link.failedAttempts >= MAX_ATTEMPTS) return { ok: false, error: "Trop d'essais. Demandez un nouveau lien au cabinet." };
  const [p] = await db.select({ birthDate: s.patients.birthDate, fileNo: s.patients.fileNo }).from(s.patients).where(eq(s.patients.id, link.patientId));
  if (!p || !checkIdentity(z.string().max(40).parse(answer), p)) {
    await db.update(s.portalLinks).set({ failedAttempts: sql`${s.portalLinks.failedAttempts} + 1` }).where(eq(s.portalLinks.id, link.id));
    return { ok: false, error: p?.birthDate ? "Date de naissance incorrecte." : "Numéro de dossier incorrect." };
  }
  await db.update(s.portalLinks).set({ failedAttempts: 0, lastSeenAt: new Date() }).where(eq(s.portalLinks.id, link.id));
  await openSession(link.id);
  await audit({ clinicId: link.clinicId, userId: null, action: "portal.open", entity: "patient", entityId: link.patientId });
  revalidatePath(`/p/${token}`);
  return { ok: true };
}

async function guard(token: string) {
  const sess = await sessionFor(token);
  if (!sess?.verified) throw new Error("unauthorized");
  return sess.link;
}

async function ownAppointment(link: { clinicId: string; patientId: string }, id: string) {
  z.string().uuid().parse(id);
  const [a] = await db.select().from(s.appointments).where(and(eq(s.appointments.id, id), eq(s.appointments.clinicId, link.clinicId), eq(s.appointments.patientId, link.patientId)));
  return a;
}

export async function confirmAppointment(token: string, id: string): Promise<R> {
  try {
    const link = await guard(token);
    const a = await ownAppointment(link, id);
    if (!a || a.startsAt < new Date() || !["booked", "confirmed"].includes(a.status)) return { ok: false, error: "Rendez-vous introuvable." };
    await db.update(s.appointments).set({ status: "confirmed" }).where(eq(s.appointments.id, a.id));
    await audit({ clinicId: link.clinicId, userId: null, action: "portal.confirm", entity: "patient", entityId: link.patientId });
    revalidatePath(`/p/${token}`);
    return { ok: true };
  } catch { return { ok: false, error: "Session expirée. Rouvrez le lien." }; }
}

export async function cancelAppointment(token: string, id: string): Promise<R> {
  try {
    const link = await guard(token);
    const a = await ownAppointment(link, id);
    if (!a || !["booked", "confirmed"].includes(a.status)) return { ok: false, error: "Rendez-vous introuvable." };
    if (!canCancelOnline(a.startsAt)) return { ok: false, error: "Moins de 24 h avant le rendez-vous : appelez le cabinet." };
    await db.update(s.appointments).set({ status: "cancelled" }).where(eq(s.appointments.id, a.id));
    await audit({ clinicId: link.clinicId, userId: null, action: "portal.cancel", entity: "patient", entityId: link.patientId });
    revalidatePath(`/p/${token}`);
    return { ok: true };
  } catch { return { ok: false, error: "Session expirée. Rouvrez le lien." }; }
}

/** Starts a Chargily checkout for the patient's next unpaid installment, in the clinic's own account. */
export async function payInstallmentOnline(token: string, installmentId: string, method: "cib" | "edahabia", lang: "fr" | "ar"): Promise<R> {
  try {
    const link = await guard(token);
    z.string().uuid().parse(installmentId);
    z.enum(["cib", "edahabia"]).parse(method);
    const [row] = await db.select({ i: s.installments, plan: s.paymentPlans }).from(s.installments).innerJoin(s.paymentPlans, eq(s.paymentPlans.id, s.installments.paymentPlanId))
      .where(and(eq(s.installments.id, installmentId), eq(s.paymentPlans.patientId, link.patientId), eq(s.paymentPlans.clinicId, link.clinicId), isNull(s.installments.paidAt)));
    if (!row || row.plan.status !== "active") return { ok: false, error: "Échéance introuvable ou déjà réglée." };
    const [first] = await db.select({ id: s.installments.id }).from(s.installments)
      .where(and(eq(s.installments.paymentPlanId, row.plan.id), isNull(s.installments.paidAt))).orderBy(asc(s.installments.seq)).limit(1);
    if (first?.id !== row.i.id) return { ok: false, error: "Réglez d'abord l'échéance la plus ancienne." };
    const [c] = await db.select({ name: s.clinics.name, key: s.clinics.chargilyKeyEnc, mode: s.clinics.chargilyMode }).from(s.clinics).where(eq(s.clinics.id, link.clinicId));
    const key = open(c?.key);
    if (!key) return { ok: false, error: "Le paiement en ligne n'est pas activé par ce cabinet." };
    const h = await headers();
    const origin = process.env.APP_URL || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
    const ref = crypto.randomUUID();
    const co = await createCheckout({
      amount: row.i.amount, method, secretKey: key, mode: c.mode, locale: lang, invoiceId: ref,
      description: `${c.name} · ${row.plan.label} · échéance ${row.i.seq}`,
      successUrl: `${origin}/p/${token}?paid=1`, failureUrl: `${origin}/p/${token}?paid=0`, webhookUrl: `${origin}/api/portal/webhook/${link.clinicId}`,
    });
    await db.insert(s.portalPayments).values({ id: ref, clinicId: link.clinicId, patientId: link.patientId, installmentId: row.i.id, amount: row.i.amount, checkoutId: co.id });
    await audit({ clinicId: link.clinicId, userId: null, action: "portal.checkout", entity: "patient", entityId: link.patientId, details: `${row.i.amount} DA` });
    return { ok: true, url: co.url };
  } catch (e) {
    console.error("portal pay", e);
    return { ok: false, error: (e as Error).message === "unauthorized" ? "Session expirée. Rouvrez le lien." : "Le paiement n'a pas pu démarrer. Réessayez ou payez au cabinet." };
  }
}
