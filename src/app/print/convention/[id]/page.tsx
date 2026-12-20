import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { db, schema as s } from "@/lib/db";
import { formatDA, fmtDate } from "@/lib/utils";
import { CONV_KINDS, periodLabel } from "@/lib/convention";
import { PrintDoc } from "../../doc";
import { clinicOf, isUuid } from "../../data";

export const metadata = { title: "Relevé convention" };

export default async function ConventionStatement({ params }: { params: Promise<{ id: string }> }) {
  const u = await requirePage("finance.read");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [r] = await db.select({ st: s.conventionStatements, c: s.conventions }).from(s.conventionStatements)
    .innerJoin(s.conventions, eq(s.conventions.id, s.conventionStatements.conventionId))
    .where(and(eq(s.conventionStatements.id, id), eq(s.conventionStatements.clinicId, u.clinicId)));
  if (!r) notFound();
  const clinic = await clinicOf(u.clinicId);
  const { st, c } = r;
  return (
    <PrintDoc clinic={clinic} lang="fr" title={`Relevé n° ${String(st.number).padStart(4, "0")}`} subtitle={`Soins de ${periodLabel(st.period)} · émis le ${fmtDate(st.createdAt)}`}>
      <div className="flex justify-between gap-6">
        <div>
          <p className="text-ink-500">Destinataire</p>
          <p className="text-lg font-bold">{c.name}</p>
          <p className="text-ink-600">{CONV_KINDS[c.kind as keyof typeof CONV_KINDS] ?? c.kind}{c.contact ? ` · ${c.contact}` : ""}</p>
        </div>
        <div className="text-end text-ink-600">
          <p>Prise en charge : <b>{c.coveragePct} %</b>{c.discountPct ? ` · tarif remisé de ${c.discountPct} %` : ""}</p>
          {c.annualCeiling ? <p>Plafond : {formatDA(c.annualCeiling)} par patient et par an</p> : null}
          {clinic.nif && <p>NIF du cabinet : {clinic.nif}</p>}
        </div>
      </div>
      <table className="mt-6 w-full text-[12px]">
        <thead><tr className="border-b-2 border-ink-200 text-left">
          <th className="py-1.5 pe-2">Date</th><th className="pe-2">Bénéficiaire</th><th className="pe-2">N° assuré</th><th className="pe-2">Code</th><th className="pe-2">Acte</th><th className="pe-2">Dent</th>
          <th className="pe-2 text-end">Tarif</th><th className="text-end">À votre charge</th>
        </tr></thead>
        <tbody>
          {st.lines.map((l) => (
            <tr key={l.treatmentId} className="border-b border-ink-100" style={{ breakInside: "avoid" }}>
              <td className="py-1.5 pe-2 whitespace-nowrap">{fmtDate(l.date)}</td><td className="pe-2">{l.patient}</td><td className="pe-2 font-mono">{l.memberNo ?? "—"}</td>
              <td className="pe-2 font-mono">{l.code ?? ""}</td><td className="pe-2">{l.label}</td><td className="pe-2">{l.tooth ?? ""}</td>
              <td className="pe-2 text-end">{formatDA(l.price)}</td><td className="text-end font-semibold">{formatDA(l.organism)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot><tr className="font-bold"><td colSpan={6} className="py-2">Total</td><td className="pe-2 text-end">{formatDA(st.total)}</td><td className="text-end">{formatDA(st.organismTotal)}</td></tr></tfoot>
      </table>
      <div className="mt-8 rounded-2xl border-2 border-brand-200 bg-brand-50 p-5 text-center">
        <p className="text-sm text-ink-500">Montant à régler au cabinet</p>
        <p className="mt-1 text-3xl font-extrabold text-brand-800">{formatDA(st.organismTotal)}</p>
        <p className="mt-1 text-ink-600">{st.lines.length} acte(s) · {new Set(st.lines.map((l) => l.patientId)).size} bénéficiaire(s)</p>
      </div>
      <div className="mt-14 flex justify-between text-ink-500"><p>Le praticien</p><p>Cachet et signature</p></div>
      <p className="no-print mt-8 text-xs text-ink-400">Modèle indicatif : vérifiez avec l&apos;organisme le format et les codes d&apos;actes attendus.</p>
    </PrintDoc>
  );
}
