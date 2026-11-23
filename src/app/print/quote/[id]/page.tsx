import { notFound } from "next/navigation";
import { and, asc, eq, ne } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { db, schema as s } from "@/lib/db";
import { formatDA, fmtDate } from "@/lib/utils";
import { PrintDoc } from "../../doc";
import { clinicOf, isUuid } from "../../data";

export const metadata = { title: "Devis" };

export default async function Quote({ params }: { params: Promise<{ id: string }> }) {
  const u = await requirePage("clinical.read");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [r] = await db.select({ plan: s.plans, p: s.patients }).from(s.plans)
    .innerJoin(s.patients, eq(s.patients.id, s.plans.patientId))
    .where(and(eq(s.plans.id, id), eq(s.plans.clinicId, u.clinicId)));
  if (!r) notFound();
  const items = await db.select().from(s.treatments)
    .where(and(eq(s.treatments.planId, id), eq(s.treatments.clinicId, u.clinicId), ne(s.treatments.status, "cancelled")))
    .orderBy(asc(s.treatments.createdAt));
  const total = items.reduce((a, t) => a + t.price, 0);
  const c = await clinicOf(u.clinicId);
  return (
    <PrintDoc clinic={c} title="Devis" subtitle={`${fmtDate(r.plan.createdAt)} · valable 3 mois`}
      footer={<p>Ce devis est établi à titre indicatif ; il peut évoluer selon les constatations cliniques en cours de traitement.</p>}>
      <p className="text-lg"><b>{r.p.lastName.toUpperCase()} {r.p.firstName}</b> <span className="text-ink-500">· dossier n° {r.p.fileNo}</span></p>
      <p className="mt-1 text-ink-600">Plan de traitement : <b>{r.plan.title}</b></p>
      <table className="mt-6 w-full border-collapse">
        <thead><tr className="bg-brand-600 text-left text-white"><th className="p-2">Acte</th><th className="p-2">Dent</th><th className="p-2 text-right">Montant</th></tr></thead>
        <tbody>
          {items.map((t) => (
            <tr key={t.id} className="border-b border-ink-100"><td className="p-2">{t.label}</td><td className="p-2">{t.tooth ?? "—"}</td><td className="p-2 text-right tabular-nums">{formatDA(t.price)}</td></tr>
          ))}
        </tbody>
        <tfoot><tr><td colSpan={2} className="p-2 text-right font-bold">Total</td><td className="p-2 text-right text-lg font-extrabold text-brand-800">{formatDA(total)}</td></tr></tfoot>
      </table>
      <div className="mt-16 grid grid-cols-2 gap-8 text-ink-500">
        <p>Bon pour accord, le patient :<br /><br />Date et signature</p>
        <p className="text-right">Le praticien</p>
      </div>
    </PrintDoc>
  );
}
