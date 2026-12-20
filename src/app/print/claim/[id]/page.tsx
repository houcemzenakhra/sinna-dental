import { notFound } from "next/navigation";
import { and, asc, eq, gte, lt } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { db, schema as s } from "@/lib/db";
import { algDateStr, formatDA, fmtDate, fromAlgLocal } from "@/lib/utils";
import { PrintDoc } from "../../doc";
import { clinicOf, isUuid } from "../../data";

export const metadata = { title: "Relevé d'actes" };

/** Act statement a patient takes to their fund (CNAS / CASNOS / mutual) to claim reimbursement. */
export default async function Claim({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ from?: string; to?: string }> }) {
  const u = await requirePage("finance.read");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const sp = await searchParams;
  const today = algDateStr(new Date());
  const ok = (d?: string) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? d : undefined);
  const to = ok(sp.to) ?? today;
  const from = ok(sp.from) ?? `${to.slice(0, 4)}-01-01`;
  const [p] = await db.select({ p: s.patients, conv: s.conventions.name }).from(s.patients).leftJoin(s.conventions, eq(s.conventions.id, s.patients.conventionId))
    .where(and(eq(s.patients.id, id), eq(s.patients.clinicId, u.clinicId)));
  if (!p) notFound();
  const end = new Date(fromAlgLocal(to, "00:00").getTime() + 86400_000);
  const [acts, pays] = await Promise.all([
    db.select({ doneAt: s.treatments.doneAt, label: s.treatments.label, tooth: s.treatments.tooth, price: s.treatments.price, code: s.acts.code, dentist: s.users.name })
      .from(s.treatments).leftJoin(s.acts, eq(s.acts.id, s.treatments.actId)).leftJoin(s.users, eq(s.users.id, s.treatments.dentistId))
      .where(and(eq(s.treatments.patientId, id), eq(s.treatments.clinicId, u.clinicId), eq(s.treatments.status, "done"),
        gte(s.treatments.doneAt, fromAlgLocal(from, "00:00")), lt(s.treatments.doneAt, end))).orderBy(asc(s.treatments.doneAt)),
    db.select({ amount: s.payments.amount, method: s.payments.method }).from(s.payments)
      .where(and(eq(s.payments.patientId, id), eq(s.payments.clinicId, u.clinicId), gte(s.payments.createdAt, fromAlgLocal(from, "00:00")), lt(s.payments.createdAt, end))),
  ]);
  const clinic = await clinicOf(u.clinicId);
  const total = acts.reduce((n, a) => n + a.price, 0);
  const paidByPatient = pays.filter((x) => x.method !== "convention").reduce((n, x) => n + x.amount, 0);
  const dentists = [...new Set(acts.map((a) => a.dentist).filter(Boolean))];
  return (
    <PrintDoc clinic={clinic} lang="fr" title="Relevé d'actes dentaires" subtitle={`Du ${fmtDate(from)} au ${fmtDate(to)}`}>
      <div className="grid grid-cols-2 gap-6">
        <div>
          <p className="text-ink-500">Assuré(e) / bénéficiaire</p>
          <p className="text-lg font-bold">{p.p.lastName.toUpperCase()} {p.p.firstName}</p>
          <p className="text-ink-600">{p.p.birthDate ? `Né(e) le ${fmtDate(p.p.birthDate)} · ` : ""}Dossier {p.p.fileNo}</p>
        </div>
        <div className="text-end">
          <p className="text-ink-500">Organisme</p>
          <p className="font-bold">{p.conv ?? "………………………………"}</p>
          <p className="text-ink-600">N° d&apos;assuré : <span className="font-mono">{p.p.memberNo ?? "………………………"}</span></p>
        </div>
      </div>
      <table className="mt-6 w-full text-[12px]">
        <thead><tr className="border-b-2 border-ink-200 text-left">
          <th className="py-1.5 pe-2">Date</th><th className="pe-2">Code</th><th className="pe-2">Désignation de l&apos;acte</th><th className="pe-2">Dent</th><th className="pe-2">Praticien</th><th className="text-end">Honoraires</th>
        </tr></thead>
        <tbody>
          {acts.length === 0 && <tr><td colSpan={6} className="py-4 text-center text-ink-400">Aucun acte réalisé sur la période.</td></tr>}
          {acts.map((a, i) => (
            <tr key={i} className="border-b border-ink-100" style={{ breakInside: "avoid" }}>
              <td className="py-1.5 pe-2 whitespace-nowrap">{fmtDate(a.doneAt)}</td><td className="pe-2 font-mono">{a.code ?? ""}</td><td className="pe-2">{a.label}</td>
              <td className="pe-2">{a.tooth ?? ""}</td><td className="pe-2">{a.dentist ?? ""}</td><td className="text-end">{formatDA(a.price)}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr className="font-bold"><td colSpan={5} className="py-2">Total des honoraires</td><td className="text-end">{formatDA(total)}</td></tr>
          <tr><td colSpan={5} className="py-1 text-ink-600">Montant acquitté par le patient sur la période</td><td className="text-end">{formatDA(paidByPatient)}</td></tr>
        </tfoot>
      </table>
      <p className="mt-6 text-ink-600">Je soussigné(e), {dentists.join(", ") || "le praticien"}, certifie avoir réalisé les actes ci-dessus.</p>
      <div className="mt-14 flex justify-between text-ink-500"><p>Fait le {fmtDate(today)}</p><p>Cachet et signature du praticien</p></div>
      <p className="no-print mt-8 text-xs text-ink-400">Modèle indicatif. Chaque caisse (CNAS, CASNOS, mutuelle) peut exiger son propre formulaire et sa nomenclature : vérifiez avant de remettre au patient.</p>
    </PrintDoc>
  );
}
