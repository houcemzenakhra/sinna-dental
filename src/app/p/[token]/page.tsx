import { notFound } from "next/navigation";
import { and, asc, desc, eq, gte, inArray, lt, ne, sql } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { sessionFor } from "@/lib/portal";
import { canCancelOnline } from "@/lib/portal-rules";
import { PortalView, VerifyView } from "./portal-view";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return { title: "Mon espace patient", robots: { index: false }, manifest: `/p/${token}/manifest.webmanifest` };
}

export default async function PortalPage({ params, searchParams }: { params: Promise<{ token: string }>; searchParams: Promise<{ paid?: string }> }) {
  const { token } = await params;
  const sess = await sessionFor(token);
  if (!sess) notFound();
  const { link } = sess;
  const [clinic] = await db.select({ name: s.clinics.name, phone: s.clinics.phone, address: s.clinics.address, city: s.clinics.city,
    bookingSlug: s.clinics.bookingSlug, bookingEnabled: s.clinics.bookingEnabled, payOnline: sql<boolean>`${s.clinics.chargilyKeyEnc} IS NOT NULL` })
    .from(s.clinics).where(eq(s.clinics.id, link.clinicId));
  const [patient] = await db.select({ id: s.patients.id, firstName: s.patients.firstName, lastName: s.patients.lastName, lang: s.patients.preferredLang, hasBirth: sql<boolean>`${s.patients.birthDate} IS NOT NULL` })
    .from(s.patients).where(eq(s.patients.id, link.patientId));
  if (!sess.verified) return <VerifyView token={token} clinic={clinic.name} byBirthDate={patient.hasBirth} lang={patient.lang === "ar" ? "ar" : "fr"} />;

  await db.update(s.portalLinks).set({ lastSeenAt: new Date() }).where(eq(s.portalLinks.id, link.id));
  const own = (t: { clinicId: any; patientId: any }) => and(eq(t.clinicId, link.clinicId), eq(t.patientId, link.patientId));
  const now = new Date();
  const [upcoming, past, plans, items, [bal], pplans, insts, pays, rx] = await Promise.all([
    db.select({ id: s.appointments.id, startsAt: s.appointments.startsAt, type: s.appointments.type, status: s.appointments.status, dentist: s.users.name })
      .from(s.appointments).leftJoin(s.users, eq(s.users.id, s.appointments.dentistId))
      .where(and(own(s.appointments), gte(s.appointments.startsAt, now), inArray(s.appointments.status, ["booked", "confirmed", "arrived"]))).orderBy(asc(s.appointments.startsAt)).limit(5),
    db.select({ id: s.appointments.id, startsAt: s.appointments.startsAt, type: s.appointments.type })
      .from(s.appointments).where(and(own(s.appointments), lt(s.appointments.startsAt, now), eq(s.appointments.status, "done"))).orderBy(desc(s.appointments.startsAt)).limit(5),
    db.select().from(s.plans).where(and(own(s.plans), ne(s.plans.status, "refused"))).orderBy(desc(s.plans.createdAt)).limit(5),
    db.select({ planId: s.treatments.planId, label: s.treatments.label, tooth: s.treatments.tooth, price: s.treatments.price, status: s.treatments.status })
      .from(s.treatments).where(and(own(s.treatments), ne(s.treatments.status, "cancelled"))),
    db.select({
      billed: sql<number>`COALESCE((SELECT SUM(price) FROM treatments WHERE patient_id = ${link.patientId} AND status = 'done'), 0)::int`,
      paid: sql<number>`COALESCE((SELECT SUM(amount) FROM payments WHERE patient_id = ${link.patientId}), 0)::int`,
    }).from(sql`(SELECT 1) x`),
    db.select().from(s.paymentPlans).where(and(own(s.paymentPlans), eq(s.paymentPlans.status, "active"))),
    db.select({ i: s.installments }).from(s.installments).innerJoin(s.paymentPlans, eq(s.paymentPlans.id, s.installments.paymentPlanId))
      .where(and(eq(s.paymentPlans.patientId, link.patientId), eq(s.paymentPlans.status, "active"))).orderBy(asc(s.installments.seq)),
    db.select({ receiptNo: s.payments.receiptNo, amount: s.payments.amount, method: s.payments.method, createdAt: s.payments.createdAt }).from(s.payments)
      .where(own(s.payments)).orderBy(desc(s.payments.createdAt)).limit(10),
    db.select({ items: s.prescriptions.items, createdAt: s.prescriptions.createdAt }).from(s.prescriptions).where(own(s.prescriptions)).orderBy(desc(s.prescriptions.createdAt)).limit(3),
  ]);
  const sp = await searchParams;
  return (
    <PortalView
      token={token}
      paid={sp.paid === "1" ? true : sp.paid === "0" ? false : null}
      lang={patient.lang === "ar" ? "ar" : "fr"}
      clinic={{ ...clinic, bookUrl: clinic.bookingEnabled && clinic.bookingSlug ? `/book/${clinic.bookingSlug}` : null }}
      patient={{ firstName: patient.firstName, lastName: patient.lastName }}
      upcoming={upcoming.map((a) => ({ ...a, startsAt: a.startsAt.toISOString(), canCancel: canCancelOnline(a.startsAt) }))}
      past={past.map((a) => ({ ...a, startsAt: a.startsAt.toISOString() }))}
      plans={plans.map((pl) => ({ id: pl.id, title: pl.title, status: pl.status, items: items.filter((t) => t.planId === pl.id) }))}
      balance={{ billed: bal.billed, paid: bal.paid, due: Math.max(0, bal.billed - bal.paid) }}
      schedules={pplans.map((pp) => ({ id: pp.id, label: pp.label, total: pp.total,
        installments: insts.filter((x) => x.i.paymentPlanId === pp.id).map(({ i }) => ({ id: i.id, seq: i.seq, dueDate: i.dueDate, amount: i.amount, paid: !!i.paidAt })) }))}
      payments={pays.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() }))}
      prescriptions={rx.map((r) => ({ items: r.items as { drug: string; dosage?: string; duration?: string }[], createdAt: r.createdAt.toISOString() }))}
    />
  );
}
