"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Trash2, Plus, X } from "lucide-react";
import { cn, fmtDate } from "@/lib/utils";
import { useServerAction } from "./ui";
import { addToothRecord, removeToothRecord } from "@/app/app/patients/actions";

export const CONDITIONS: Record<string, { label: string; color: string; surface: boolean }> = {
  caries: { label: "Carie", color: "#f8553f", surface: true },
  filled: { label: "Obturation", color: "#0a8379", surface: true },
  sealant: { label: "Scellement", color: "#2aeccf", surface: true },
  crown: { label: "Couronne", color: "#d97706", surface: false },
  root_canal: { label: "Traitement canalaire", color: "#7c3aed", surface: false },
  implant: { label: "Implant", color: "#334155", surface: false },
  bridge: { label: "Bridge", color: "#b45309", surface: false },
  fracture: { label: "Fracture", color: "#ea580c", surface: false },
  to_extract: { label: "À extraire", color: "#e53a22", surface: false },
  missing: { label: "Absente", color: "#a9bebe", surface: false },
  healthy: { label: "Saine", color: "#10b981", surface: false },
};

type Rec = { id: string; tooth: number; surfaces: string | null; condition: string; note: string | null; createdAt: Date | string };

const UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
const LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
const UPPER_KID = [55, 54, 53, 52, 51, 61, 62, 63, 64, 65];
const LOWER_KID = [85, 84, 83, 82, 81, 71, 72, 73, 74, 75];

/** Which on-screen side is mesial: quadrants on the patient's right (1,4,5,8) are drawn on the left, so mesial is on the right. */
const mesialRight = (t: number) => [1, 4, 5, 8].includes(Math.floor(t / 10));

function toothState(recs: Rec[]) {
  const sorted = [...recs].sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
  const surf: Record<string, string> = {};
  let whole: string | null = null;
  for (const r of sorted) {
    const c = CONDITIONS[r.condition];
    if (!c) continue;
    if (r.condition === "healthy") { whole = null; for (const k of Object.keys(surf)) delete surf[k]; continue; }
    if (c.surface && r.surfaces) for (const ch of r.surfaces) surf[ch] = r.condition;
    else if (!c.surface) whole = r.condition;
  }
  return { surf, whole };
}

function ToothSvg({ n, recs, selected, onClick, i }: { n: number; recs: Rec[]; selected: boolean; onClick: () => void; i: number }) {
  const { surf, whole } = toothState(recs);
  const mr = mesialRight(n);
  const upper = [1, 2, 5, 6].includes(Math.floor(n / 10));
  const fill = (k: string) => (surf[k] ? CONDITIONS[surf[k]].color : "#ffffff");
  const left = mr ? "D" : "M";
  const right = mr ? "M" : "D";
  const missing = whole === "missing";
  const ring = whole && !missing ? CONDITIONS[whole].color : null;
  return (
    <motion.button
      type="button"
      onClick={onClick}
      initial={{ opacity: 0, y: upper ? -10 : 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: i * 0.015, type: "spring", stiffness: 200, damping: 18 }}
      whileHover={{ scale: 1.12, y: upper ? 2 : -2 }}
      whileTap={{ scale: 0.95 }}
      className={cn("group relative flex flex-col items-center gap-0.5 rounded-lg p-0.5 transition", selected && "bg-mint-100/70 shadow-glow")}
      aria-label={`Dent ${n}`}
    >
      {upper && <span className={cn("text-[10px] font-bold tabular-nums", selected ? "text-brand-700" : "text-ink-400")}>{n}</span>}
      <svg viewBox="0 0 40 40" className={cn("h-7 w-7 md:h-8 md:w-8 xl:h-9 xl:w-9 2xl:h-11 2xl:w-11", missing && "opacity-30")}>
        {ring && <rect x="1" y="1" width="38" height="38" rx="9" fill="none" stroke={ring} strokeWidth="3" />}
        <g stroke="#a9bebe" strokeWidth="1.2" strokeLinejoin="round">
          <polygon points="4,4 36,4 26,14 14,14" fill={fill("V")} />
          <polygon points="4,36 36,36 26,26 14,26" fill={fill("L")} />
          <polygon points="4,4 14,14 14,26 4,36" fill={fill(left)} />
          <polygon points="36,4 26,14 26,26 36,36" fill={fill(right)} />
          <rect x="14" y="14" width="12" height="12" fill={fill("O")} />
        </g>
        {missing && <path d="M6 6 L34 34 M34 6 L6 34" stroke="#5f7c7d" strokeWidth="3" strokeLinecap="round" />}
        {whole === "implant" && <path d="M20 9 v22 M15 14 h10 M15 19 h10 M15 24 h10" stroke="#fff" strokeWidth="2" />}
        {whole === "root_canal" && <path d="M20 8 v24" stroke="#fff" strokeWidth="3" strokeLinecap="round" />}
        {whole === "to_extract" && <circle cx="20" cy="20" r="15" fill="none" stroke="#e53a22" strokeWidth="2.5" strokeDasharray="4 3" />}
      </svg>
      {!upper && <span className={cn("text-[10px] font-bold tabular-nums", selected ? "text-brand-700" : "text-ink-400")}>{n}</span>}
    </motion.button>
  );
}

export function Odontogram({ patientId, records, canEdit }: { patientId: string; records: Rec[]; canEdit: boolean }) {
  const [kid, setKid] = useState(false);
  const [sel, setSel] = useState<number | null>(null);
  const [cond, setCond] = useState("caries");
  const [faces, setFaces] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const { pending, exec } = useServerAction();

  const byTooth = useMemo(() => {
    const m = new Map<number, Rec[]>();
    for (const r of records) m.set(r.tooth, [...(m.get(r.tooth) ?? []), r]);
    return m;
  }, [records]);

  const up = kid ? UPPER_KID : UPPER;
  const low = kid ? LOWER_KID : LOWER;
  const selRecs = sel ? [...(byTooth.get(sel) ?? [])].sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt)) : [];
  const isSurface = CONDITIONS[cond]?.surface;

  const row = (teeth: number[], offset: number) => (
    <div className="mx-auto flex w-max gap-0.5">
      {teeth.map((t, i) => (
        <div key={t} className={cn(i === teeth.length / 2 && "ml-1.5 border-l-2 border-dashed border-ink-200 pl-1.5 2xl:ml-3 2xl:pl-3")}>
          <ToothSvg n={t} i={i + offset} recs={byTooth.get(t) ?? []} selected={sel === t} onClick={() => { setSel(t); setFaces([]); setNote(""); }} />
        </div>
      ))}
    </div>
  );

  return (
    <div className="grid items-start gap-6 xl:grid-cols-[1fr_320px]">
      <div className="card relative overflow-hidden p-4 sm:p-6">
        <div className="pointer-events-none absolute inset-0 grid-fade opacity-60" />
        <div className="relative mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-xl bg-ink-100 p-1 text-xs font-semibold">
            {[["Adulte", false], ["Enfant", true]].map(([l, v]) => (
              <button key={String(l)} onClick={() => { setKid(v as boolean); setSel(null); }}
                className={cn("relative rounded-lg px-3 py-1.5 transition", kid === v ? "text-brand-800" : "text-ink-500")}>
                {kid === v && <motion.span layoutId="dent-toggle" className="absolute inset-0 rounded-lg bg-white shadow" />}
                <span className="relative">{l as string}</span>
              </button>
            ))}
          </div>
          <p className="text-xs text-ink-400">Numérotation FDI · vue praticien</p>
        </div>
        <div className="relative space-y-3 overflow-x-auto pb-2">
          <p className="text-center text-[11px] font-semibold uppercase tracking-widest text-ink-400">Maxillaire</p>
          {row(up, 0)}
          <div className="mx-auto h-px max-w-xl bg-gradient-to-r from-transparent via-ink-200 to-transparent" />
          {row(low, up.length)}
          <p className="text-center text-[11px] font-semibold uppercase tracking-widest text-ink-400">Mandibule</p>
        </div>
        <div className="relative mt-5 flex flex-wrap gap-x-4 gap-y-1.5">
          {Object.entries(CONDITIONS).map(([k, c]) => (
            <span key={k} className="flex items-center gap-1.5 text-xs text-ink-600"><span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />{c.label}</span>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {sel ? (
          <motion.div key={sel} initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 20 }} className="glass-strong p-5">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-lg font-bold text-ink-950">Dent {sel}</h3>
              <button onClick={() => setSel(null)} className="btn-ghost h-8 w-8 p-0" aria-label="Fermer"><X className="h-4 w-4" /></button>
            </div>
            {canEdit && (
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-1.5">
                  {Object.entries(CONDITIONS).map(([k, c]) => (
                    <button key={k} type="button" onClick={() => setCond(k)}
                      className={cn("flex items-center gap-2 rounded-lg border px-2 py-1.5 text-left text-xs font-semibold transition",
                        cond === k ? "border-brand-400 bg-brand-50 text-brand-800 shadow-glow" : "border-ink-100 bg-white text-ink-600 hover:border-ink-200")}>
                      <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.color }} />{c.label}
                    </button>
                  ))}
                </div>
                {isSurface && (
                  <div>
                    <p className="label">Faces</p>
                    <div className="flex gap-1.5">
                      {["M", "O", "D", "V", "L"].map((f) => (
                        <button key={f} type="button" onClick={() => setFaces((x) => (x.includes(f) ? x.filter((y) => y !== f) : [...x, f]))}
                          className={cn("h-9 w-9 rounded-lg border text-sm font-bold transition", faces.includes(f) ? "border-coral-400 bg-coral-500 text-white" : "border-ink-200 bg-white text-ink-600")}>{f}</button>
                      ))}
                    </div>
                  </div>
                )}
                <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className="input" placeholder="Note (facultatif)" />
                <button disabled={pending || (isSurface && faces.length === 0)} className="btn-primary w-full"
                  onClick={() => exec(() => addToothRecord({ patientId, tooth: sel, condition: cond as never, surfaces: isSurface ? faces.join("") : "", note }), { onDone: (r) => r.ok && (setFaces([]), setNote("")) })}>
                  <Plus className="h-4 w-4" /> Ajouter au schéma
                </button>
              </div>
            )}
            <div className="mt-5">
              <p className="label">Historique</p>
              {selRecs.length === 0 && <p className="text-sm text-ink-400">Aucun constat pour cette dent.</p>}
              <ul className="space-y-2">
                {selRecs.map((r) => (
                  <motion.li layout key={r.id} className="flex items-start gap-2 rounded-xl bg-white/70 p-2.5 text-sm">
                    <span className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: CONDITIONS[r.condition]?.color }} />
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-ink-800">{CONDITIONS[r.condition]?.label ?? r.condition} {r.surfaces && <span className="text-ink-400">· {r.surfaces}</span>}</p>
                      {r.note && <p className="text-xs text-ink-500">{r.note}</p>}
                      <p className="text-[11px] text-ink-400">{fmtDate(r.createdAt)}</p>
                    </div>
                    {canEdit && (
                      <button onClick={() => exec(() => removeToothRecord(r.id))} className="text-ink-300 transition hover:text-coral-600" aria-label="Retirer"><Trash2 className="h-4 w-4" /></button>
                    )}
                  </motion.li>
                ))}
              </ul>
            </div>
          </motion.div>
        ) : (
          <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="glass grid place-items-center p-8 text-center">
            <div>
              <div className="mx-auto mb-3 grid h-14 w-14 animate-floaty place-items-center rounded-2xl bg-gradient-to-br from-mint-300 to-brand-500 text-2xl text-white shadow-lift">🦷</div>
              <p className="font-semibold text-ink-800">Sélectionnez une dent</p>
              <p className="mt-1 text-sm text-ink-500">{canEdit ? "pour voir son historique et saisir un constat." : "pour voir son historique."}</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
