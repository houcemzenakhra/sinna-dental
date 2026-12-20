"use client";

import { useState } from "react";
import { Building2, Printer } from "lucide-react";
import { useServerAction } from "@/components/ui";
import { setPatientConvention } from "@/app/app/conventions/actions";

export type ConvOption = { id: string; name: string; coveragePct: number; discountPct: number };

/** Links the patient to their employer / mutual agreement and prints the act statement for their fund. */
export function ConventionCard({ patientId, conventionId, memberNo, options, canEdit }: {
  patientId: string; conventionId: string | null; memberNo: string | null; options: ConvOption[]; canEdit: boolean;
}) {
  const { exec, pending } = useServerAction();
  const [conv, setConv] = useState(conventionId ?? "");
  const [no, setNo] = useState(memberNo ?? "");
  const cur = options.find((o) => o.id === conventionId);
  const year = new Date().getFullYear();
  return (
    <div className="card p-5 lg:col-span-3">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
        <div>
          <h3 className="flex items-center gap-2 font-bold text-ink-950"><Building2 className="h-4 w-4 text-brand-600" /> Prise en charge & remboursement</h3>
          <p className="text-sm text-ink-500">{cur ? `${cur.name} : ${cur.coveragePct} % pris en charge${cur.discountPct ? `, tarif remisé de ${cur.discountPct} %` : ""}${memberNo ? ` · n° ${memberNo}` : ""}` : "Aucune convention : le patient règle la totalité."}</p>
        </div>
        <a href={`/print/claim/${patientId}?from=${year}-01-01`} target="_blank" rel="noreferrer" className="btn-outline h-9 shrink-0"><Printer className="h-4 w-4" /> Relevé d&apos;actes (CNAS/CASNOS)</a>
      </div>
      {canEdit && options.length > 0 && (
        <form className="mt-3 grid gap-2 sm:grid-cols-[1fr_1fr_auto]" onSubmit={(e) => { e.preventDefault(); exec(() => setPatientConvention(patientId, conv || null, no)); }}>
          <select className="input" value={conv} onChange={(e) => setConv(e.target.value)} aria-label="Convention">
            <option value="">Sans convention</option>
            {options.map((o) => <option key={o.id} value={o.id}>{o.name} ({o.coveragePct} %)</option>)}
          </select>
          <input className="input font-mono" value={no} onChange={(e) => setNo(e.target.value)} placeholder="N° d'assuré / matricule" aria-label="Numéro d'assuré" />
          <button className="btn-primary" disabled={pending}>Enregistrer</button>
        </form>
      )}
    </div>
  );
}
