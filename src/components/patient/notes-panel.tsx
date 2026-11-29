"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Mic, MicOff, Sparkles, Save, NotebookPen, ShieldCheck, Bot } from "lucide-react";
import { useServerAction } from "@/components/ui";
import { cn, fmtDateTime } from "@/lib/utils";
import { useDictation } from "@/lib/speech";
import { draftSoap, saveClinicalNote } from "@/app/app/patients/notes-actions";

export type NoteRecord = { id: string; createdAt: string; dentist: string | null; subjective: string | null; objective: string | null; assessment: string | null; plan: string | null; aiDrafted: boolean };

const SECTIONS = [
  ["subjective", "S · Subjectif", "Motif, symptômes rapportés"],
  ["objective", "O · Objectif", "Examen clinique, tests, radios"],
  ["assessment", "A · Évaluation", "Diagnostic"],
  ["plan", "P · Plan", "Actes réalisés, prescriptions, suite"],
] as const;
type Key = (typeof SECTIONS)[number][0];
const empty = { subjective: "", objective: "", assessment: "", plan: "" };

export function NotesPanel({ patientId, notes, canWrite, aiOn }: { patientId: string; notes: NoteRecord[]; canWrite: boolean; aiOn: boolean }) {
  const [transcript, setTranscript] = useState("");
  const [soap, setSoap] = useState<Record<Key, string>>(empty);
  const [ai, setAi] = useState(false);
  const { exec, pending } = useServerAction();
  const dict = useDictation((t) => setTranscript((x) => (x ? `${x} ${t.trim()}` : t.trim())));
  const hasDraft = Object.values(soap).some(Boolean);

  return (
    <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
      {canWrite && (
        <div className="card space-y-4 p-5">
          <div className="flex items-center justify-between gap-3">
            <h3 className="flex items-center gap-2 font-bold text-ink-950"><NotebookPen className="h-4 w-4 text-brand-600" /> Nouvelle note</h3>
            {dict.supported && (
              <button onClick={dict.listening ? dict.stop : dict.start} className={cn("btn h-9", dict.listening ? "bg-coral-500 text-white" : "btn-outline")}>
                {dict.listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}{dict.listening ? "Arrêter la dictée" : "Dicter"}
              </button>
            )}
          </div>
          <div>
            <label className="label">Dictée ou notes en vrac</label>
            <textarea value={transcript + (dict.interim ? ` ${dict.interim}` : "")} onChange={(e) => setTranscript(e.target.value)} rows={5} maxLength={6000}
              placeholder="Ex. : douleur 36 depuis 3 jours au froid, carie distale profonde, test au froid positif prolongé, pulpite irréversible, pulpotomie faite, Doliprane 1 g…" className="input" />
            <div className="mt-2 flex items-center justify-between gap-3">
              <p className="text-xs text-ink-500">{aiOn ? "Nom, téléphone et date de naissance sont retirés avant l'envoi à l'IA." : "Assistant IA non activé : la note est triée par mots-clés."}</p>
              <button disabled={pending || transcript.trim().length < 10} onClick={() => exec(() => draftSoap(patientId, transcript), { onDone: (r) => { if (r.ok) { setSoap(r.data.soap); setAi(r.data.ai); } } })}
                className="btn-accent h-9 shrink-0"><Sparkles className="h-4 w-4" /> Structurer en SOAP</button>
            </div>
          </div>
          <div className="grid gap-3">
            {SECTIONS.map(([k, l, ph]) => (
              <div key={k}><label className="label">{l}</label>
                <textarea value={soap[k]} onChange={(e) => setSoap({ ...soap, [k]: e.target.value })} rows={2} placeholder={ph} maxLength={3000}
                  className={cn("input", ai && soap[k] && "border-mint-300 bg-mint-50/40")} /></div>
            ))}
          </div>
          {ai && hasDraft && <p className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900"><ShieldCheck className="h-4 w-4 shrink-0" />Brouillon généré par l&apos;IA. Vous restez responsable du contenu : relisez chaque section avant d&apos;enregistrer.</p>}
          <div className="flex justify-end gap-2">
            {hasDraft && <button onClick={() => { setSoap(empty); setAi(false); }} className="btn-ghost">Effacer</button>}
            <button disabled={pending || !hasDraft} onClick={() => exec(() => saveClinicalNote({ patientId, transcript, ...soap, aiDrafted: ai }), {
              onDone: (r) => { if (r.ok) { setSoap(empty); setTranscript(""); setAi(false); } } })} className="btn-primary"><Save className="h-4 w-4" /> Enregistrer la note</button>
          </div>
        </div>
      )}
      <div className={cn("space-y-3", !canWrite && "lg:col-span-2")}>
        {notes.length === 0 && <p className="card p-10 text-center text-sm text-ink-400">Aucune note clinique.</p>}
        {notes.map((n, i) => (
          <motion.div key={n.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="card p-4">
            <div className="mb-2 flex items-center justify-between text-xs text-ink-500">
              <span className="font-semibold text-ink-700">{fmtDateTime(n.createdAt)}{n.dentist ? ` · ${n.dentist}` : ""}</span>
              {n.aiDrafted && <span className="chip bg-mint-100 text-brand-800"><Bot className="h-3 w-3" /> rédigé avec l&apos;IA</span>}
            </div>
            <dl className="space-y-1.5 text-sm">
              {SECTIONS.filter(([k]) => n[k]).map(([k, l]) => (
                <div key={k} className="grid grid-cols-[110px_1fr] gap-2"><dt className="font-semibold text-brand-700">{l}</dt><dd className="whitespace-pre-line text-ink-800">{n[k]}</dd></div>
              ))}
            </dl>
          </motion.div>
        ))}
      </div>
    </div>
  );
}
