"use server";

import { conventionPrice } from "@/lib/convention";

import { z } from "zod";
import { and, eq, sql } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { run, formToObject, UserError } from "@/lib/action";
import { can } from "@/lib/auth/rbac";
import { assertPatient } from "@/lib/guards";
import { revalidatePath } from "next/cache";

const uuid = z.string().uuid("Identifiant invalide");
const opt = (max: number) => z.string().max(max).optional().transform((v) => (v ? v : null));

const patientSchema = z.object({
  firstName: z.string().min(1, "Prénom requis").max(60),
  lastName: z.string().min(1, "Nom requis").max(60),
  sex: z.enum(["F", "M"]),
  birthDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Date de naissance invalide").optional().or(z.literal("")).transform((v) => v || null),
  phone: z.string().max(20).regex(/^[0-9 +().-]*$/, "Téléphone invalide").optional().transform((v) => v || null),
  email: z.string().email("E-mail invalide").max(120).optional().or(z.literal("")).transform((v) => v || null),
  address: opt(200), city: opt(80), bloodGroup: opt(4),
  allergies: opt(300), conditions: opt(300), medications: opt(300), notes: opt(1000),
  preferredLang: z.enum(["fr", "ar"]).default("fr"),
  consent: z.string().optional(),
});

export async function createPatient(fd: FormData) {
  return run(async () => {
    const u = await requirePermission("patients.write");
    const d = patientSchema.parse(formToObject(fd));
    const [{ next }] = await db.select({ next: sql<number>`COALESCE(MAX(${s.patients.fileNo}), 1000) + 1` })
      .from(s.patients).where(eq(s.patients.clinicId, u.clinicId));
    const { consent, ...rest } = d;
    const [p] = await db.insert(s.patients).values({
      ...rest, clinicId: u.clinicId, fileNo: next, consentAt: consent ? new Date() : null,
    }).returning({ id: s.patients.id });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "patient.create", entity: "patient", entityId: p.id, details: `Dossier ${next}` });
    return { ok: true, id: p.id, message: "Patient créé" };
  });
}

export async function updatePatient(id: string, fd: FormData) {
  return run(async () => {
    const u = await requirePermission("patients.write");
    await assertPatient(u.clinicId, id);
    const d = patientSchema.parse(formToObject(fd));
    const { consent, ...rest } = d;
    const values: Partial<typeof s.patients.$inferInsert> = { ...rest };
    // Medical fields can only be changed by roles allowed to see them.
    if (!can(u.role, "medical.read")) {
      delete values.allergies; delete values.conditions; delete values.medications; delete values.bloodGroup;
    }
    if (consent) values.consentAt = new Date();
    await db.update(s.patients).set(values).where(and(eq(s.patients.id, id), eq(s.patients.clinicId, u.clinicId)));
    await audit({ clinicId: u.clinicId, userId: u.id, action: "patient.update", entity: "patient", entityId: id });
    return { ok: true, message: "Dossier mis à jour" };
  });
}

export async function setArchived(id: string, archived: boolean) {
  return run(async () => {
    const u = await requirePermission("patients.archive");
    await assertPatient(u.clinicId, id);
    await db.update(s.patients).set({ archived }).where(and(eq(s.patients.id, id), eq(s.patients.clinicId, u.clinicId)));
    await audit({ clinicId: u.clinicId, userId: u.id, action: archived ? "patient.archive" : "patient.restore", entity: "patient", entityId: id });
    return { ok: true, message: archived ? "Patient archivé" : "Patient restauré" };
  });
}

const CONDITIONS = ["caries", "filled", "crown", "missing", "root_canal", "implant", "fracture", "sealant", "bridge", "to_extract", "healthy"] as const;
const toothSchema = z.object({
  patientId: uuid,
  tooth: z.coerce.number().int().refine((t) => [1, 2, 3, 4, 5, 6, 7, 8].includes(Math.floor(t / 10)) && t % 10 >= 1 && t % 10 <= 8, "Dent invalide"),
  condition: z.enum(CONDITIONS),
  surfaces: z.string().regex(/^[MODVL]*$/, "Faces invalides").max(5).optional(),
  note: z.string().max(300).optional(),
});

export async function addToothRecord(input: z.input<typeof toothSchema>) {
  return run(async () => {
    const u = await requirePermission("clinical.write");
    const d = toothSchema.parse(input);
    await assertPatient(u.clinicId, d.patientId);
    await db.insert(s.toothRecords).values({ ...d, surfaces: d.surfaces || null, note: d.note || null, clinicId: u.clinicId, createdBy: u.id });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "chart.add", entity: "patient", entityId: d.patientId, details: `Dent ${d.tooth}: ${d.condition} ${d.surfaces ?? ""}` });
    return { ok: true, message: `Dent ${d.tooth} mise à jour` };
  });
}

export async function removeToothRecord(id: string) {
  return run(async () => {
    const u = await requirePermission("clinical.write");
    uuid.parse(id);
    const [r] = await db.delete(s.toothRecords).where(and(eq(s.toothRecords.id, id), eq(s.toothRecords.clinicId, u.clinicId))).returning();
    if (!r) throw new UserError("Élément introuvable");
    await audit({ clinicId: u.clinicId, userId: u.id, action: "chart.remove", entity: "patient", entityId: r.patientId, details: `Dent ${r.tooth}: ${r.condition} supprimé` });
    return { ok: true, message: "Constat retiré" };
  });
}

const treatmentSchema = z.object({
  patientId: uuid,
  actId: uuid,
  tooth: z.coerce.number().int().min(11).max(85).optional().or(z.literal("")).transform((v) => (v === "" ? null : v ?? null)),
  price: z.coerce.number().int().min(0).max(5_000_000).optional(),
  status: z.enum(["planned", "done"]),
  planId: uuid.optional().or(z.literal("")).transform((v) => v || null),
  notes: z.string().max(300).optional(),
});

export async function addTreatment(input: z.input<typeof treatmentSchema>) {
  return run(async () => {
    const u = await requirePermission("clinical.write");
    const d = treatmentSchema.parse(input);
    await assertPatient(u.clinicId, d.patientId);
    const [act] = await db.select().from(s.acts).where(and(eq(s.acts.id, d.actId), eq(s.acts.clinicId, u.clinicId))).limit(1);
    if (!act) throw new UserError("Acte introuvable");
    if (d.planId) {
      const [pl] = await db.select({ id: s.plans.id }).from(s.plans).where(and(eq(s.plans.id, d.planId), eq(s.plans.clinicId, u.clinicId), eq(s.plans.patientId, d.patientId)));
      if (!pl) throw new UserError("Plan introuvable");
    }
    // Patients under an agreement get its tariff unless the price was changed by hand.
    let price = d.price ?? act.price;
    if (price === act.price) {
      const [c] = await db.select({ discount: s.conventions.discountPct }).from(s.patients).innerJoin(s.conventions, eq(s.conventions.id, s.patients.conventionId))
        .where(and(eq(s.patients.id, d.patientId), eq(s.conventions.active, true)));
      if (c?.discount) price = conventionPrice(act.price, c.discount);
    }
    await db.insert(s.treatments).values({
      clinicId: u.clinicId, patientId: d.patientId, actId: act.id, label: act.name, tooth: d.tooth,
      price, status: d.status, planId: d.planId, dentistId: u.id,
      doneAt: d.status === "done" ? new Date() : null, notes: d.notes || null,
    });
    await audit({ clinicId: u.clinicId, userId: u.id, action: d.status === "done" ? "treatment.done" : "treatment.plan", entity: "patient", entityId: d.patientId, details: `${act.code} ${d.tooth ?? ""}` });
    return { ok: true, message: d.status === "done" ? "Acte enregistré" : "Acte ajouté au plan" };
  });
}

export async function setTreatmentStatus(id: string, status: "done" | "cancelled" | "in_progress") {
  return run(async () => {
    const u = await requirePermission("clinical.write");
    uuid.parse(id);
    z.enum(["done", "cancelled", "in_progress"]).parse(status);
    const [t] = await db.select().from(s.treatments).where(and(eq(s.treatments.id, id), eq(s.treatments.clinicId, u.clinicId)));
    if (!t) throw new UserError("Acte introuvable");
    if (t.status === "done") throw new UserError("Un acte réalisé ne peut plus être modifié (traçabilité).");
    await db.update(s.treatments).set({ status, doneAt: status === "done" ? new Date() : null, dentistId: status === "done" ? u.id : t.dentistId })
      .where(eq(s.treatments.id, id));
    await audit({ clinicId: u.clinicId, userId: u.id, action: `treatment.${status}`, entity: "patient", entityId: t.patientId, details: t.label });
    return { ok: true, message: status === "done" ? "Acte réalisé" : status === "cancelled" ? "Acte annulé" : "Acte en cours" };
  });
}

export async function createPlan(patientId: string, title: string) {
  return run(async () => {
    const u = await requirePermission("clinical.write");
    await assertPatient(u.clinicId, patientId);
    const t = z.string().min(2, "Titre trop court").max(100).parse(title);
    const [p] = await db.insert(s.plans).values({ clinicId: u.clinicId, patientId, title: t, createdBy: u.id }).returning({ id: s.plans.id });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "plan.create", entity: "patient", entityId: patientId, details: t });
    return { ok: true, id: p.id, message: "Plan créé" };
  });
}

export async function setPlanStatus(id: string, status: "proposed" | "accepted" | "refused" | "completed") {
  return run(async () => {
    const u = await requirePermission("clinical.write");
    uuid.parse(id);
    z.enum(["proposed", "accepted", "refused", "completed"]).parse(status);
    const [p] = await db.update(s.plans).set({ status }).where(and(eq(s.plans.id, id), eq(s.plans.clinicId, u.clinicId))).returning();
    if (!p) throw new UserError("Plan introuvable");
    await audit({ clinicId: u.clinicId, userId: u.id, action: `plan.${status}`, entity: "patient", entityId: p.patientId, details: p.title });
    return { ok: true, message: "Plan mis à jour" };
  });
}

const rxSchema = z.object({
  patientId: uuid,
  items: z.array(z.object({
    drug: z.string().min(2, "Médicament requis").max(120),
    dosage: z.string().min(1, "Posologie requise").max(160),
    duration: z.string().max(60),
  })).min(1, "Ajoutez au moins un médicament").max(12),
  notes: z.string().max(500).optional(),
});

export async function createPrescription(input: z.input<typeof rxSchema>) {
  return run(async () => {
    const u = await requirePermission("prescriptions.write");
    const d = rxSchema.parse(input);
    await assertPatient(u.clinicId, d.patientId);
    const [r] = await db.insert(s.prescriptions).values({ clinicId: u.clinicId, patientId: d.patientId, dentistId: u.id, items: d.items, notes: d.notes || null }).returning({ id: s.prescriptions.id });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "prescription.create", entity: "patient", entityId: d.patientId });
    return { ok: true, id: r.id, message: "Ordonnance créée" };
  });
}

export async function deleteAttachment(id: string) {
  return run(async () => {
    const u = await requirePermission("imaging.write");
    z.string().uuid().parse(id);
    const [row] = await db.delete(s.attachments).where(and(eq(s.attachments.id, id), eq(s.attachments.clinicId, u.clinicId)))
      .returning({ patientId: s.attachments.patientId, filename: s.attachments.filename });
    if (!row) throw new UserError("Fichier introuvable");
    await audit({ clinicId: u.clinicId, userId: u.id, action: "attachment.delete", entity: "patient", entityId: row.patientId, details: row.filename });
    revalidatePath(`/app/patients/${row.patientId}`);
    return { ok: true, message: "Fichier supprimé" };
  });
}
