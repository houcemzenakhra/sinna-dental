"use server";

import { z } from "zod";
import { and, eq, gt, like, sql } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { headers } from "next/headers";
import { db, schema as s } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { run, UserError } from "@/lib/action";
import { assertPatient } from "@/lib/guards";
import { formatDA } from "@/lib/utils";
import { EXPLAIN_SYSTEM, SOAP_SYSTEM, aiAvailable, chat, extractJson, redact, ruleBasedSoap, templateExplanation, type Soap } from "@/lib/ai";

const DAILY_AI_CALLS = 150;

/** Checks the clinic opted in, the role may use AI and the daily budget is not spent. Returns the OIDC token if any. */
async function aiGate(clinicId: string) {
  const [c] = await db.select({ on: s.clinics.aiEnabled }).from(s.clinics).where(eq(s.clinics.id, clinicId));
  const oidc = (await headers()).get("x-vercel-oidc-token");
  if (!c?.on || !aiAvailable(oidc)) return { enabled: false as const, oidc };
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.auditLogs)
    .where(and(eq(s.auditLogs.clinicId, clinicId), like(s.auditLogs.action, "ai.%"), gt(s.auditLogs.createdAt, new Date(Date.now() - 86400_000))));
  if (n >= DAILY_AI_CALLS) throw new UserError("Quota quotidien de l'assistant IA atteint. Réessayez demain.");
  return { enabled: true as const, oidc };
}

export async function draftSoap(patientId: string, transcript: string) {
  return run(async () => {
    const u = await requirePermission("clinical.write");
    z.string().uuid().parse(patientId);
    const text = z.string().trim().min(10, "Dictée trop courte").max(6000, "Dictée trop longue").parse(transcript);
    await assertPatient(u.clinicId, patientId);
    const gate = await requirePermission("ai.use").then(() => aiGate(u.clinicId)).catch((e) => { if (e instanceof UserError) throw e; return { enabled: false as const, oidc: null }; });
    if (!gate.enabled) return { ok: true, message: "Note structurée (sans IA) : vérifiez les sections", data: { soap: ruleBasedSoap(text), ai: false } };
    const [pat] = await db.select({ f: s.patients.firstName, l: s.patients.lastName }).from(s.patients).where(eq(s.patients.id, patientId));
    let soap: Soap | null = null;
    try {
      const reply = await chat({ system: SOAP_SYSTEM, user: redact(text, [pat?.f, pat?.l]), oidc: gate.oidc });
      const j = extractJson<Partial<Soap>>(reply);
      if (j) soap = { subjective: String(j.subjective ?? ""), objective: String(j.objective ?? ""), assessment: String(j.assessment ?? ""), plan: String(j.plan ?? "") };
    } catch (e) {
      console.error("ai soap", e);
    }
    await audit({ clinicId: u.clinicId, userId: u.id, action: "ai.soap", entity: "patient", entityId: patientId, details: soap ? "ok" : "fallback" });
    if (!soap) return { ok: true, message: "IA indisponible : note structurée sans IA", data: { soap: ruleBasedSoap(text), ai: false } };
    return { ok: true, message: "Brouillon rédigé par l'IA : relisez avant d'enregistrer", data: { soap, ai: true } };
  });
}

const noteSchema = z.object({
  patientId: z.string().uuid(),
  transcript: z.string().max(6000).optional().default(""),
  subjective: z.string().max(3000).default(""),
  objective: z.string().max(3000).default(""),
  assessment: z.string().max(3000).default(""),
  plan: z.string().max(3000).default(""),
  aiDrafted: z.boolean().default(false),
});

export async function saveClinicalNote(input: z.input<typeof noteSchema>) {
  return run(async () => {
    const u = await requirePermission("clinical.write");
    const d = noteSchema.parse(input);
    await assertPatient(u.clinicId, d.patientId);
    if (![d.subjective, d.objective, d.assessment, d.plan].some((x) => x.trim())) throw new UserError("La note est vide.");
    await db.insert(s.clinicalNotes).values({ clinicId: u.clinicId, dentistId: u.id, patientId: d.patientId, transcript: d.transcript || null,
      subjective: d.subjective || null, objective: d.objective || null, assessment: d.assessment || null, plan: d.plan || null, aiDrafted: d.aiDrafted });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "note.create", entity: "patient", entityId: d.patientId, details: d.aiDrafted ? "brouillon IA validé" : undefined });
    revalidatePath(`/app/patients/${d.patientId}`);
    return { ok: true, message: "Note clinique enregistrée" };
  });
}

/** Patient-friendly explanation of a treatment plan, in French or Arabic, to print or send by WhatsApp. */
export async function explainPlan(planId: string, lang: "fr" | "ar") {
  return run(async () => {
    const u = await requirePermission("clinical.read");
    z.string().uuid().parse(planId);
    z.enum(["fr", "ar"]).parse(lang);
    const [plan] = await db.select().from(s.plans).where(and(eq(s.plans.id, planId), eq(s.plans.clinicId, u.clinicId)));
    if (!plan) throw new UserError("Plan introuvable");
    const items = (await db.select({ label: s.treatments.label, tooth: s.treatments.tooth, price: s.treatments.price, status: s.treatments.status })
      .from(s.treatments).where(and(eq(s.treatments.planId, plan.id), eq(s.treatments.clinicId, u.clinicId)))).filter((t) => t.status !== "cancelled");
    if (!items.length) throw new UserError("Ce plan ne contient aucun acte.");
    const total = formatDA(items.reduce((a, t) => a + t.price, 0));
    const gate = await requirePermission("ai.use").then(() => aiGate(u.clinicId)).catch((e) => { if (e instanceof UserError) throw e; return { enabled: false as const, oidc: null }; });
    if (gate.enabled) {
      try {
        const list = items.map((t) => `- ${t.label}${t.tooth ? ` (dent ${t.tooth})` : ""} : ${formatDA(t.price)}`).join("\n");
        const text = (await chat({ system: EXPLAIN_SYSTEM[lang], user: `Plan « ${plan.title} »\n${list}\nTotal : ${total}`, oidc: gate.oidc, maxTokens: 700 })).trim();
        await audit({ clinicId: u.clinicId, userId: u.id, action: "ai.explain", entity: "patient", entityId: plan.patientId });
        if (text) return { ok: true, message: "Explication rédigée par l'IA : relisez-la avant de la remettre", data: { text, ai: true } };
      } catch (e) {
        console.error("ai explain", e);
      }
    }
    return { ok: true, message: "Explication préparée", data: { text: templateExplanation(lang, items, total), ai: false } };
  });
}

export async function setAiEnabled(on: boolean) {
  return run(async () => {
    const u = await requirePermission("settings.manage");
    await db.update(s.clinics).set({ aiEnabled: z.boolean().parse(on) }).where(eq(s.clinics.id, u.clinicId));
    await audit({ clinicId: u.clinicId, userId: u.id, action: "settings.ai", details: on ? "activé" : "désactivé" });
    revalidatePath("/app/settings");
    return { ok: true, message: on ? "Assistant IA activé" : "Assistant IA désactivé" };
  });
}
