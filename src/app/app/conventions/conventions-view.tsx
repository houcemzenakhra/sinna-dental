"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Building2, Plus, Pencil, FileText, Printer, HandCoins, Ban, Users, Clock, Wallet, Info } from "lucide-react";
import { FadeIn, Modal, useServerAction } from "@/components/ui";
import { cn, formatDA, fmtDate } from "@/lib/utils";
import { CONV_KINDS, ageDays, periodLabel, type StatementLine } from "@/lib/convention";
import { cancelStatement, issueStatement, saveConvention, settleStatement } from "./actions";

type Conv = { id: string; name: string; kind: string; contact: string | null; discountPct: number; coveragePct: number; annualCeiling: number | null;
  active: boolean; notes: string | null; patients: number; owed: number };
type Stmt = { id: string; number: number; period: string; total: number; organismTotal: number; status: string; lines: number; createdAt: string; paidAt: string | null; paidRef: string | null };

const ST_STYLE: Record<string, [string, string]> = {
  issued: ["En attente de paiement", "bg-amber-100 text-amber-800"],
  paid: ["Encaissé", "bg-brand-100 text-brand-800"],
  cancelled: ["Annulé", "bg-ink-100 text-ink-500"],
};

export function ConventionsView({ canWrite, period, selectedId, conventions, draft, statements, owedAll, lateCount }: {
  canWrite: boolean; period: string; selectedId: string | null; conventions: Conv[];
  draft: { lines: StatementLine[]; total: number; organismTotal: number } | null; statements: Stmt[]; owedAll: number; lateCount: number;
}) {
  const router = useRouter();
  const { exec, pending } = useServerAction();
  const [edit, setEdit] = useState<Partial<Conv> | null>(null);
  const [settle, setSettle] = useState<Stmt | null>(null);
  const sel = conventions.find((c) => c.id === selectedId);
  const go = (c: string | null, m: string) => router.push(`/app/conventions?${c ? `c=${c}&` : ""}m=${m}`);
  const covered = conventions.filter((c) => c.active).reduce((n, c) => n + c.patients, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="page-title">Conventions & tiers payant</h1>
          <p className="mt-1 text-sm text-ink-500">Entreprises, mutuelles et caisses : tarif conventionné, part prise en charge, relevé mensuel et suivi de ce qui reste dû.</p>
        </div>
        {canWrite && <button onClick={() => setEdit({ kind: "company", discountPct: 0, coveragePct: 80, annualCeiling: null })} className="btn-primary"><Plus className="h-4 w-4" /> Nouvelle convention</button>}
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { icon: Building2, label: "Conventions actives", value: String(conventions.filter((c) => c.active).length) },
          { icon: Users, label: "Patients couverts", value: String(covered) },
          { icon: Wallet, label: "Reste dû par les organismes", value: formatDA(owedAll), hint: lateCount ? `${lateCount} relevé(s) de plus de 60 jours` : undefined },
        ].map((k, i) => (
          <FadeIn key={k.label} delay={i * 0.05} className="glass p-5">
            <k.icon className="h-5 w-5 text-brand-600" />
            <p className="mt-3 text-2xl font-extrabold tabular-nums text-ink-950">{k.value}</p>
            <p className="text-sm text-ink-500">{k.label}</p>
            {k.hint && <p className="mt-1 text-xs font-semibold text-coral-600">{k.hint}</p>}
          </FadeIn>
        ))}
      </div>

      {conventions.length === 0 ? (
        <div className="card p-10 text-center">
          <Building2 className="mx-auto h-10 w-10 text-brand-500" />
          <p className="mt-3 font-bold text-ink-950">Aucune convention</p>
          <p className="mx-auto mt-1 max-w-md text-sm text-ink-500">Ajoutez l&apos;entreprise ou la mutuelle de vos patients, puis rattachez chaque patient depuis son dossier (onglet Aperçu).</p>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
          <div className="space-y-2">
            {conventions.map((c) => (
              <button key={c.id} onClick={() => go(c.id, period)} className={cn("w-full rounded-2xl border p-4 text-start transition", c.id === selectedId ? "border-brand-300 bg-white shadow-glass" : "border-transparent bg-white/60 hover:bg-white", !c.active && "opacity-60")}>
                <div className="flex items-start justify-between gap-2">
                  <p className="font-bold text-ink-950">{c.name}</p>
                  <span className="chip bg-ink-100 text-ink-600">{CONV_KINDS[c.kind as keyof typeof CONV_KINDS] ?? c.kind}</span>
                </div>
                <p className="mt-1 text-xs text-ink-500">{c.coveragePct} % pris en charge{c.discountPct ? ` · remise ${c.discountPct} %` : ""}{c.annualCeiling ? ` · plafond ${formatDA(c.annualCeiling)}/an` : ""}</p>
                <p className="mt-1 text-xs text-ink-500">{c.patients} patient(s){c.owed ? <> · <b className="text-coral-600">{formatDA(c.owed)} dû</b></> : ""}{!c.active ? " · inactive" : ""}</p>
              </button>
            ))}
          </div>

          {sel && (
            <div className="space-y-6">
              <div className="glass-strong p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-ink-950">{sel.name}</h2>
                    <p className="text-sm text-ink-500">{sel.contact || "Pas de contact"}{sel.notes ? ` · ${sel.notes}` : ""}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input type="month" value={period} onChange={(e) => e.target.value && go(sel.id, e.target.value)} className="input h-10 w-44" aria-label="Mois du relevé" />
                    {canWrite && <button onClick={() => setEdit(sel)} className="btn-outline h-10"><Pencil className="h-4 w-4" /> Modifier</button>}
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <h3 className="font-bold capitalize text-ink-950">Actes à facturer · {periodLabel(period)}</h3>
                  {canWrite && draft && draft.lines.length > 0 && (
                    <button disabled={pending} onClick={() => exec(() => issueStatement(sel.id, period), { onDone: (r) => { if (r.ok && r.id) window.open(`/print/convention/${r.id}`, "_blank"); } })} className="btn-primary h-10">
                      <FileText className="h-4 w-4" /> Émettre le relevé ({formatDA(draft.organismTotal)})</button>
                  )}
                </div>
                {!draft || draft.lines.length === 0 ? (
                  <p className="mt-3 text-sm text-ink-400">Aucun acte non facturé ce mois-ci pour les patients de cette convention.</p>
                ) : (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead><tr className="text-left text-xs uppercase tracking-wide text-ink-400">
                        <th className="py-2 pe-3">Date</th><th className="pe-3">Patient</th><th className="pe-3">N° assuré</th><th className="pe-3">Acte</th><th className="pe-3 text-end">Tarif</th><th className="pe-3 text-end">Organisme</th><th className="text-end">Patient</th>
                      </tr></thead>
                      <tbody className="divide-y divide-ink-100">
                        {draft.lines.map((l) => (
                          <tr key={l.treatmentId}>
                            <td className="py-2 pe-3 whitespace-nowrap">{fmtDate(l.date)}</td>
                            <td className="pe-3"><Link href={`/app/patients/${l.patientId}`} className="font-medium text-brand-700 hover:underline">{l.patient}</Link></td>
                            <td className="pe-3 font-mono text-xs">{l.memberNo ?? "—"}</td>
                            <td className="pe-3">{l.code ? <span className="font-mono text-xs text-ink-400">{l.code} </span> : null}{l.label}{l.tooth ? ` · ${l.tooth}` : ""}</td>
                            <td className="pe-3 text-end tabular-nums">{formatDA(l.price)}</td>
                            <td className="pe-3 text-end font-semibold tabular-nums text-brand-700">{formatDA(l.organism)}</td>
                            <td className="text-end tabular-nums">{formatDA(l.patientShare)}</td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot><tr className="font-bold"><td colSpan={4} className="py-2">Total</td><td className="pe-3 text-end">{formatDA(draft.total)}</td><td className="pe-3 text-end text-brand-700">{formatDA(draft.organismTotal)}</td><td className="text-end">{formatDA(draft.total - draft.organismTotal)}</td></tr></tfoot>
                    </table>
                  </div>
                )}
              </div>

              <div className="card p-5">
                <h3 className="mb-3 font-bold text-ink-950">Relevés émis</h3>
                {statements.length === 0 && <p className="text-sm text-ink-400">Aucun relevé pour cette convention.</p>}
                <ul className="divide-y divide-ink-100">
                  {statements.map((st) => {
                    const age = ageDays(new Date(st.createdAt));
                    return (
                      <motion.li layout key={st.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                        <div>
                          <p className="font-semibold text-ink-900">Relevé n° {st.number} · <span className="capitalize">{periodLabel(st.period)}</span></p>
                          <p className="text-xs text-ink-500">{st.lines} acte(s) · émis le {fmtDate(st.createdAt)}{st.paidAt ? ` · encaissé le ${fmtDate(st.paidAt)}${st.paidRef ? ` (${st.paidRef})` : ""}` : ""}</p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold tabular-nums text-ink-900">{formatDA(st.organismTotal)}</span>
                          <span className={cn("chip", ST_STYLE[st.status]?.[1])}>{ST_STYLE[st.status]?.[0]}</span>
                          {st.status === "issued" && <span className={cn("chip", age > 60 ? "bg-coral-100 text-coral-700" : "bg-ink-50 text-ink-600")}><Clock className="h-3 w-3" /> {age} j</span>}
                          <a href={`/print/convention/${st.id}`} target="_blank" rel="noreferrer" className="btn-ghost h-8"><Printer className="h-4 w-4" /> Imprimer</a>
                          {canWrite && st.status === "issued" && <>
                            <button onClick={() => setSettle(st)} className="btn-outline h-8"><HandCoins className="h-4 w-4" /> Encaisser</button>
                            <button disabled={pending} onClick={() => { if (confirm(`Annuler le relevé n° ${st.number} ?`)) exec(() => cancelStatement(st.id)); }} className="btn-ghost h-8 text-coral-600"><Ban className="h-4 w-4" /></button>
                          </>}
                        </div>
                      </motion.li>
                    );
                  })}
                </ul>
              </div>
            </div>
          )}
        </div>
      )}

      <p className="flex items-start gap-2 text-xs text-ink-400"><Info className="mt-0.5 h-4 w-4 shrink-0" />
        Le relevé et la feuille d&apos;actes imprimés sont des modèles indicatifs : vérifiez avec chaque organisme (CNAS, CASNOS, mutuelle, entreprise) le formulaire et les codes qu&apos;il exige.</p>

      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Modifier la convention" : "Nouvelle convention"}>
        {edit && (
          <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            const ceil = String(f.get("annualCeiling") ?? "").trim();
            exec(() => saveConvention({
              id: edit.id, name: String(f.get("name")), kind: String(f.get("kind")) as keyof typeof CONV_KINDS, contact: String(f.get("contact") ?? ""),
              discountPct: Number(f.get("discountPct")), coveragePct: Number(f.get("coveragePct")), annualCeiling: ceil ? Number(ceil) : null,
              notes: String(f.get("notes") ?? ""), active: edit.id ? f.get("active") === "on" : true,
            }), { onDone: (r) => { if (r.ok) setEdit(null); } });
          }}>
            <div className="sm:col-span-2"><label className="label" htmlFor="cv-name">Nom</label><input id="cv-name" name="name" required defaultValue={edit.name} className="input" placeholder="Sonelgaz, Mutuelle des enseignants…" /></div>
            <div><label className="label" htmlFor="cv-kind">Type</label>
              <select id="cv-kind" name="kind" defaultValue={edit.kind} className="input">{Object.entries(CONV_KINDS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></div>
            <div><label className="label" htmlFor="cv-contact">Contact</label><input id="cv-contact" name="contact" defaultValue={edit.contact ?? ""} className="input" placeholder="Service social, téléphone…" /></div>
            <div><label className="label" htmlFor="cv-cov">Part prise en charge (%)</label><input id="cv-cov" name="coveragePct" type="number" min={0} max={100} required defaultValue={edit.coveragePct} className="input" /></div>
            <div><label className="label" htmlFor="cv-disc">Remise sur le tarif (%)</label><input id="cv-disc" name="discountPct" type="number" min={0} max={100} required defaultValue={edit.discountPct} className="input" /></div>
            <div><label className="label" htmlFor="cv-ceil">Plafond annuel par patient (DA)</label><input id="cv-ceil" name="annualCeiling" type="number" min={0} defaultValue={edit.annualCeiling ?? ""} className="input" placeholder="Sans plafond" /></div>
            <div><label className="label" htmlFor="cv-notes">Notes</label><input id="cv-notes" name="notes" defaultValue={edit.notes ?? ""} className="input" placeholder="Délai de paiement, pièces à joindre…" /></div>
            {edit.id && <label className="flex items-center gap-2 text-sm sm:col-span-2"><input type="checkbox" name="active" defaultChecked={edit.active} className="accent-brand-600" /> Convention active</label>}
            <button className="btn-primary sm:col-span-2" disabled={pending}>Enregistrer</button>
          </form>
        )}
      </Modal>

      <Modal open={!!settle} onClose={() => setSettle(null)} title={settle ? `Encaisser le relevé n° ${settle.number}` : ""}>
        {settle && (
          <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); const ref = String(new FormData(e.currentTarget).get("ref") ?? ""); exec(() => settleStatement(settle.id, ref), { onDone: (r) => { if (r.ok) setSettle(null); } }); }}>
            <p className="text-sm text-ink-600">Montant reçu de l&apos;organisme : <b>{formatDA(settle.organismTotal)}</b>. Un reçu est créé pour chaque patient du relevé, ce qui met son solde à jour.</p>
            <div><label className="label" htmlFor="st-ref">Référence du virement ou du chèque</label><input id="st-ref" name="ref" className="input" placeholder="Vir. n° 2026-1187" /></div>
            <button className="btn-primary w-full" disabled={pending}>Confirmer l&apos;encaissement</button>
          </form>
        )}
      </Modal>
    </div>
  );
}
