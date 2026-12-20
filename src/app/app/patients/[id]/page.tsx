import { notFound } from "next/navigation";
import Link from "next/link";
import { and, asc, desc, eq, gte, isNull } from "drizzle-orm";
import { ChevronLeft } from "lucide-react";
import type { AnyPgColumn } from "drizzle-orm/pg-core";
import { requirePage } from "@/lib/auth/session";
import { can, ROLE_PERMISSIONS } from "@/lib/auth/rbac";
import { db, schema as s } from "@/lib/db";
import { clinicActs, getPatient, patientBalances } from "@/lib/queries";
import { audit } from "@/lib/audit";
import { PatientView } from "./patient-view";

export default async function PatientPage({ params }: { params: Promise<{ id: string }> }) {
  const u = await requirePage("patients.read");
  const { id } = await params;
  const p = await getPatient(u.clinicId, id);
  if (!p) notFound();

  const clinical = can(u.role, "clinical.read");
  const finance = can(u.role, "finance.read");
  const agenda = can(u.role, "agenda.read");
  const scope = (t: { clinicId: AnyPgColumn; patientId: AnyPgColumn }) =>
    and(eq(t.clinicId, u.clinicId), eq(t.patientId, p.id));

  const medicalRead = can(u.role, "medical.read");
  const [teeth, treatments, plans, payments, rx, appts, acts, bal, files, intakes, perio, notes, [clinic], pplans, insts, steri, [portal], convs] = await Promise.all([
    clinical ? db.select().from(s.toothRecords).where(scope(s.toothRecords)) : [],
    clinical || finance ? db.select().from(s.treatments).where(scope(s.treatments)).orderBy(desc(s.treatments.createdAt)) : [],
    clinical ? db.select().from(s.plans).where(scope(s.plans)).orderBy(desc(s.plans.createdAt)) : [],
    finance ? db.select().from(s.payments).where(scope(s.payments)).orderBy(desc(s.payments.createdAt)) : [],
    clinical ? db.select().from(s.prescriptions).where(scope(s.prescriptions)).orderBy(desc(s.prescriptions.createdAt)) : [],
    agenda ? db.select().from(s.appointments).where(and(scope(s.appointments), gte(s.appointments.startsAt, new Date(Date.now() - 90 * 86400000)))).orderBy(asc(s.appointments.startsAt)) : [],
    clinical ? clinicActs(u.clinicId) : [],
    finance ? patientBalances(u.clinicId, [p.id]) : null,
    clinical ? db.select({ id: s.attachments.id, kind: s.attachments.kind, tooth: s.attachments.tooth, filename: s.attachments.filename, mime: s.attachments.mime,
      size: s.attachments.size, note: s.attachments.note, createdAt: s.attachments.createdAt })
      .from(s.attachments).where(scope(s.attachments)).orderBy(desc(s.attachments.createdAt)) : [],
    medicalRead ? db.select({ id: s.intakeForms.id, status: s.intakeForms.status, lang: s.intakeForms.lang, createdAt: s.intakeForms.createdAt, submittedAt: s.intakeForms.submittedAt,
      expiresAt: s.intakeForms.expiresAt, signedName: s.intakeForms.signedName, answers: s.intakeForms.answers, signature: s.intakeForms.signature })
      .from(s.intakeForms).where(scope(s.intakeForms)).orderBy(desc(s.intakeForms.createdAt)).limit(10) : [],
    clinical ? db.select({ id: s.perioCharts.id, createdAt: s.perioCharts.createdAt, teeth: s.perioCharts.teeth, notes: s.perioCharts.notes, dentist: s.users.name })
      .from(s.perioCharts).leftJoin(s.users, eq(s.users.id, s.perioCharts.dentistId)).where(scope(s.perioCharts)).orderBy(desc(s.perioCharts.createdAt)).limit(12) : [],
    clinical ? db.select({ id: s.clinicalNotes.id, createdAt: s.clinicalNotes.createdAt, dentist: s.users.name, subjective: s.clinicalNotes.subjective,
      objective: s.clinicalNotes.objective, assessment: s.clinicalNotes.assessment, plan: s.clinicalNotes.plan, aiDrafted: s.clinicalNotes.aiDrafted })
      .from(s.clinicalNotes).leftJoin(s.users, eq(s.users.id, s.clinicalNotes.dentistId)).where(scope(s.clinicalNotes)).orderBy(desc(s.clinicalNotes.createdAt)).limit(30) : [],
    db.select({ aiEnabled: s.clinics.aiEnabled }).from(s.clinics).where(eq(s.clinics.id, u.clinicId)),
    finance ? db.select().from(s.paymentPlans).where(scope(s.paymentPlans)).orderBy(desc(s.paymentPlans.createdAt)) : [],
    finance ? db.select({ i: s.installments }).from(s.installments).innerJoin(s.paymentPlans, eq(s.paymentPlans.id, s.installments.paymentPlanId))
      .where(scope(s.paymentPlans)).orderBy(asc(s.installments.seq)) : [],
    clinical ? db.select({ code: s.steriPacks.code, contents: s.steriPacks.contents, usedAt: s.steriPacks.usedAt, cycleNo: s.steriCycles.cycleNo, cycleStatus: s.steriCycles.status })
      .from(s.steriPacks).innerJoin(s.steriCycles, eq(s.steriCycles.id, s.steriPacks.cycleId))
      .where(and(eq(s.steriPacks.clinicId, u.clinicId), eq(s.steriPacks.usedPatientId, id))).orderBy(desc(s.steriPacks.usedAt)).limit(30) : [],
    db.select({ createdAt: s.portalLinks.createdAt, lastSeenAt: s.portalLinks.lastSeenAt }).from(s.portalLinks)
      .where(and(eq(s.portalLinks.clinicId, u.clinicId), eq(s.portalLinks.patientId, id), isNull(s.portalLinks.revokedAt))).limit(1),
    db.select({ id: s.conventions.id, name: s.conventions.name, coveragePct: s.conventions.coveragePct, discountPct: s.conventions.discountPct }).from(s.conventions)
      .where(and(eq(s.conventions.clinicId, u.clinicId), eq(s.conventions.active, true))).orderBy(asc(s.conventions.name)),
  ]);

  // Reading a medical record is itself an auditable event.
  await audit({ clinicId: u.clinicId, userId: u.id, action: "patient.view", entity: "patient", entityId: p.id });

  const medical = can(u.role, "medical.read");
  const safePatient = medical ? p : { ...p, allergies: null, conditions: null, medications: null, bloodGroup: null };

  return (
    <div className="space-y-6">
      <Link href="/app/patients" className="btn-ghost -ml-3 h-8 text-ink-500"><ChevronLeft className="h-4 w-4" /> Patients</Link>
      <PatientView
        patient={safePatient}
        perms={[...ROLE_PERMISSIONS[u.role]]}
        teeth={teeth}
        treatments={treatments}
        plans={plans}
        payments={payments}
        prescriptions={rx}
        appointments={appts}
        acts={acts}
        balance={bal?.get(p.id) ?? null}
        files={files.map((f) => ({ ...f, createdAt: f.createdAt.toISOString() }))}
        paymentPlans={pplans.map((pp) => ({ id: pp.id, label: pp.label, total: pp.total, status: pp.status, createdAt: pp.createdAt.toISOString(),
          installments: insts.filter((x) => x.i.paymentPlanId === pp.id).map(({ i }) => ({ id: i.id, seq: i.seq, dueDate: i.dueDate, amount: i.amount, paidAt: i.paidAt?.toISOString() ?? null, paymentId: i.paymentId })) }))}
        steri={steri.map((x) => ({ ...x, usedAt: x.usedAt!.toISOString() }))}
        notes={notes.map((n) => ({ ...n, createdAt: n.createdAt.toISOString() }))}
        aiOn={clinic.aiEnabled && can(u.role, "ai.use")}
        perio={perio.map((r) => ({ ...r, createdAt: r.createdAt.toISOString() }))}
        conventions={convs}
        portal={portal ? { createdAt: portal.createdAt.toISOString(), lastSeenAt: portal.lastSeenAt?.toISOString() ?? null } : null}
        intakes={intakes.map((f) => ({ ...f, createdAt: f.createdAt.toISOString(), submittedAt: f.submittedAt?.toISOString() ?? null, expiresAt: f.expiresAt.toISOString() }))}
      />
    </div>
  );
}
