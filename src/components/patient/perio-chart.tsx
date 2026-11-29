"use client";

import { useEffect, useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, MicOff, Save, History, Keyboard, Droplet, TrendingDown, TrendingUp, Trash2, Plus } from "lucide-react";
import { useServerAction } from "@/components/ui";
import { cn, fmtDate } from "@/lib/utils";
import { useDictation } from "@/lib/speech";
import {
  LOWER, UPPER, advance, applyDictation, emptyChart, perioStats, setDepth, siteDelta, type Cursor, type Face, type PerioChart,
} from "@/lib/perio";
import { deletePerioChart, savePerioChart } from "@/app/app/patients/perio-actions";

export type PerioRecord = { id: string; createdAt: string; teeth: PerioChart; notes: string | null; dentist: string | null };

const depthTone = (pd: number | null) =>
  pd == null ? "bg-white text-ink-300" : pd >= 6 ? "bg-coral-500 text-white" : pd >= 4 ? "bg-amber-300 text-amber-950" : "bg-brand-50 text-brand-800";

export function PerioPanel({ patientId, records, canEdit }: { patientId: string; records: PerioRecord[]; canEdit: boolean }) {
  const [mode, setMode] = useState<"view" | "edit">(records.length || !canEdit ? "view" : "edit");
  const [selected, setSelected] = useState<string | null>(records[0]?.id ?? null);
  const [compareTo, setCompareTo] = useState<string | null>(records[1]?.id ?? null);
  const [chart, setChart] = useState<PerioChart>(() => emptyChart());
  const [cursor, setCursor] = useState<Cursor>({ tooth: 18, face: "b", site: 0 });
  const [notes, setNotes] = useState("");
  const [log, setLog] = useState<string[]>([]);
  const { exec, pending } = useServerAction();

  const shown = mode === "edit" ? chart : records.find((r) => r.id === selected)?.teeth ?? emptyChart();
  const before = mode === "edit" ? records[0]?.teeth ?? null : records.find((r) => r.id === compareTo)?.teeth ?? null;
  const stats = useMemo(() => perioStats(shown), [shown]);
  const prevStats = useMemo(() => (before ? perioStats(before) : null), [before]);

  const dict = useDictation((text) => {
    const r = applyDictation(chart, cursor, text);
    setChart(r.chart); setCursor(r.cursor);
    setLog((l) => [text.trim(), ...l].slice(0, 6));
  });

  // Keyboard entry, Florida-probe style: digits fill and advance, B toggles bleeding, arrows move.
  useEffect(() => {
    if (mode !== "edit") return;
    const h = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "TEXTAREA" || (e.target as HTMLElement)?.tagName === "INPUT") return;
      if (/^[0-9]$/.test(e.key)) { e.preventDefault(); const c = setDepth(chart, cursor, Number(e.key)); setChart(c); setCursor(advance(c, cursor)); }
      else if (e.key.toLowerCase() === "b") {
        e.preventDefault();
        const c = JSON.parse(JSON.stringify(chart)) as PerioChart;
        const prev = cursor.site > 0 ? { ...cursor, site: cursor.site - 1 } : cursor;
        const s = c[String(prev.tooth)][prev.face][prev.site]; s.bop = !s.bop; setChart(c);
      } else if (e.key === "ArrowRight") setCursor(advance(chart, cursor));
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [mode, chart, cursor]);

  const toggleBop = (t: number, f: Face, i: number) => {
    if (mode !== "edit") return;
    const c = JSON.parse(JSON.stringify(chart)) as PerioChart;
    c[String(t)][f][i].bop = !c[String(t)][f][i].bop; setChart(c);
  };
  const toggleMissing = (t: number) => {
    if (mode !== "edit") return;
    const c = JSON.parse(JSON.stringify(chart)) as PerioChart;
    c[String(t)].missing = !c[String(t)].missing; setChart(c);
  };
  const setMob = (t: number) => {
    if (mode !== "edit") return;
    const c = JSON.parse(JSON.stringify(chart)) as PerioChart;
    c[String(t)].mob = (c[String(t)].mob + 1) % 4; setChart(c);
  };

  const Row = ({ teeth, lowerJaw }: { teeth: number[]; lowerJaw?: boolean }) => (
    <div className="grid min-w-[900px] grid-cols-16 gap-1" style={{ gridTemplateColumns: "repeat(16, minmax(0, 1fr))" }}>
      {teeth.map((t) => {
        const tooth = shown[String(t)];
        const faces: Face[] = lowerJaw ? ["l", "b"] : ["b", "l"];
        return (
          <div key={t} className={cn("rounded-lg border p-1 transition", tooth.missing ? "border-dashed border-ink-200 bg-ink-50 opacity-50" : "border-ink-100 bg-white",
            mode === "edit" && cursor.tooth === t && "ring-2 ring-mint-400")}>
            {faces.map((f, fi) => (
              <div key={f} className={cn("flex gap-px", fi === 1 && "mt-1")}>
                {tooth[f].map((s, i) => {
                  const d = siteDelta(shown, before, t, f, i);
                  const active = mode === "edit" && cursor.tooth === t && cursor.face === f && cursor.site === i;
                  return (
                    <button key={i} type="button" disabled={tooth.missing}
                      onClick={() => mode === "edit" && setCursor({ tooth: t, face: f, site: i })}
                      onContextMenu={(e) => { e.preventDefault(); toggleBop(t, f, i); }}
                      title={`${t} ${f === "b" ? "vestibulaire" : "palatin/lingual"} site ${i + 1}${d ? ` (${d > 0 ? "+" : ""}${d} mm)` : ""}`}
                      className={cn("relative h-6 flex-1 rounded text-[11px] font-bold tabular-nums", depthTone(s.pd), active && "outline outline-2 outline-brand-600")}>
                      {s.pd ?? "·"}
                      {s.bop && <span className="absolute right-0 top-0 h-1.5 w-1.5 rounded-full bg-coral-600 ring-1 ring-white" />}
                      {d !== null && d !== 0 && <span className={cn("absolute -bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full", d < 0 ? "bg-brand-500" : "bg-coral-600")} />}
                    </button>
                  );
                })}
              </div>
            ))}
            <div className="mt-1 flex items-center justify-between px-0.5 text-[10px]">
              <button type="button" onClick={() => toggleMissing(t)} className="font-bold text-ink-700">{t}</button>
              <button type="button" onClick={() => setMob(t)} className={cn("rounded px-1", tooth.mob ? "bg-sky-100 font-bold text-sky-800" : "text-ink-300")}>M{tooth.mob}</button>
            </div>
          </div>
        );
      })}
    </div>
  );

  const Kpi = ({ l, v, p, unit, good }: { l: string; v: number; p?: number | null; unit?: string; good: "down" | "up" }) => {
    const diff = p == null ? null : Math.round((v - p) * 10) / 10;
    const better = diff == null || diff === 0 ? null : good === "down" ? diff < 0 : diff > 0;
    return (
      <div className="rounded-xl border border-ink-100 bg-white px-4 py-3">
        <p className="text-xs text-ink-500">{l}</p>
        <p className="text-xl font-extrabold tabular-nums text-ink-950">{v}{unit}</p>
        {diff !== null && diff !== 0 && (
          <p className={cn("flex items-center gap-1 text-xs font-semibold", better ? "text-brand-700" : "text-coral-600")}>
            {diff < 0 ? <TrendingDown className="h-3 w-3" /> : <TrendingUp className="h-3 w-3" />}{diff > 0 ? "+" : ""}{diff}{unit} vs précédent
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-center">
        <div className="flex flex-wrap items-center gap-2">
          {mode === "view" && records.length > 0 && (
            <>
              <History className="h-4 w-4 text-ink-400" />
              <select value={selected ?? ""} onChange={(e) => setSelected(e.target.value)} className="input h-9 w-auto">
                {records.map((r) => <option key={r.id} value={r.id}>{fmtDate(r.createdAt)}{r.dentist ? ` · ${r.dentist}` : ""}</option>)}
              </select>
              <span className="text-sm text-ink-400">comparer à</span>
              <select value={compareTo ?? ""} onChange={(e) => setCompareTo(e.target.value || null)} className="input h-9 w-auto">
                <option value="">—</option>
                {records.filter((r) => r.id !== selected).map((r) => <option key={r.id} value={r.id}>{fmtDate(r.createdAt)}</option>)}
              </select>
            </>
          )}
          {mode === "edit" && <p className="text-sm text-ink-500"><Keyboard className="mr-1 inline h-4 w-4" />Chiffres au clavier, <b>B</b> = saignement, clic droit = saignement, clic sur le n° = dent absente.</p>}
        </div>
        <div className="flex gap-2">
          {canEdit && mode === "view" && <button onClick={() => { setChart(emptyChart()); setCursor({ tooth: 18, face: "b", site: 0 }); setMode("edit"); }} className="btn-primary h-9"><Plus className="h-4 w-4" /> Nouveau bilan</button>}
          {canEdit && mode === "view" && selected && (
            <button onClick={() => { if (confirm("Supprimer ce bilan ?")) exec(() => deletePerioChart(selected)); }} className="btn-ghost h-9 text-coral-600"><Trash2 className="h-4 w-4" /></button>
          )}
          {mode === "edit" && (
            <>
              {dict.supported && (
                <button onClick={dict.listening ? dict.stop : dict.start} className={cn("btn h-9", dict.listening ? "bg-coral-500 text-white" : "btn-outline")}>
                  {dict.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}{dict.listening ? "Arrêter" : "Dicter"}
                </button>
              )}
              {records.length > 0 && <button onClick={() => setMode("view")} className="btn-ghost h-9">Annuler</button>}
              <button disabled={pending} onClick={() => exec(() => savePerioChart(patientId, chart, notes), { onDone: (r) => { if (r.ok) { setMode("view"); setSelected(r.id ?? null); setCompareTo(records[0]?.id ?? null); } } })}
                className="btn-primary h-9"><Save className="h-4 w-4" /> Enregistrer</button>
            </>
          )}
        </div>
      </div>

      <AnimatePresence>
        {mode === "edit" && (dict.listening || log.length > 0) && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
            className="glass flex items-center gap-3 px-4 py-3 text-sm">
            {dict.listening && <span className="relative flex h-3 w-3"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-coral-400 opacity-75" /><span className="relative h-3 w-3 rounded-full bg-coral-500" /></span>}
            <span className="text-ink-500">Dites : « dent 16, 3 2 4, saignement, palatin 2 2 3, mobilité 1 »</span>
            <span className="ml-auto truncate font-mono text-ink-700">{dict.interim || log[0]}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {(mode === "edit" || records.length > 0) ? (
        <>
          <div className="grid gap-3 sm:grid-cols-5">
            <Kpi l="Profondeur moyenne" v={stats.meanPd} p={prevStats?.meanPd} unit=" mm" good="down" />
            <Kpi l="Sites ≥ 4 mm" v={stats.deep4} p={prevStats?.deep4} good="down" />
            <Kpi l="Sites ≥ 6 mm" v={stats.deep6} p={prevStats?.deep6} good="down" />
            <Kpi l="Saignement (BOP)" v={stats.bopPct} p={prevStats?.bopPct} unit=" %" good="down" />
            <Kpi l="Sites mesurés" v={stats.sites} good="up" />
          </div>
          <div className="card space-y-3 overflow-x-auto p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Maxillaire · vestibulaire en haut, palatin en bas</p>
            <Row teeth={UPPER} />
            <div className="my-2 border-t border-dashed border-ink-200" />
            <Row teeth={LOWER} lowerJaw />
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Mandibule · lingual en haut, vestibulaire en bas</p>
            <div className="flex flex-wrap gap-4 pt-1 text-xs text-ink-500">
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-brand-50 ring-1 ring-brand-200" /> 1–3 mm</span>
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-amber-300" /> 4–5 mm</span>
              <span className="flex items-center gap-1.5"><span className="h-3 w-3 rounded bg-coral-500" /> ≥ 6 mm</span>
              <span className="flex items-center gap-1.5"><Droplet className="h-3 w-3 text-coral-600" /> saignement</span>
              {before && <span className="flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-brand-500" /> amélioré · <span className="h-1.5 w-1.5 rounded-full bg-coral-600" /> aggravé</span>}
            </div>
          </div>
          {mode === "edit"
            ? <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={1000} placeholder="Observations (tartre, hygiène, plan de maintenance…)" className="input" />
            : records.find((r) => r.id === selected)?.notes && <p className="card p-4 text-sm text-ink-700">{records.find((r) => r.id === selected)?.notes}</p>}
        </>
      ) : (
        <p className="card p-10 text-center text-sm text-ink-400">Aucun bilan parodontal pour ce patient.</p>
      )}
    </div>
  );
}
