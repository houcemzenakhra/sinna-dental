"use client";

import { useState } from "react";
import { Sparkles, Copy, MessageCircle, Printer, Loader2 } from "lucide-react";
import { Modal, useServerAction, useToast } from "@/components/ui";
import { cn } from "@/lib/utils";
import { waLink } from "@/lib/reminder-text";
import { explainPlan } from "@/app/app/patients/notes-actions";

/** "Explain to the patient": a plain-language handout of the plan, FR or AR, to hand over or send. */
export function ExplainPlan({ planId, phone, preferredLang }: { planId: string; phone: string | null; preferredLang: string }) {
  const [open, setOpen] = useState(false);
  const [lang, setLang] = useState<"fr" | "ar">(preferredLang === "ar" ? "ar" : "fr");
  const [res, setRes] = useState<{ text: string; ai: boolean } | null>(null);
  const { exec, pending } = useServerAction();
  const toast = useToast();
  const run = (l: "fr" | "ar") => { setLang(l); setRes(null); exec(() => explainPlan(planId, l), { onDone: (r) => { if (r.ok) setRes(r.data); } }); };
  return (
    <>
      <button onClick={() => { setOpen(true); run(lang); }} className="btn-ghost h-8 text-xs text-coral-600"><Sparkles className="h-3.5 w-3.5" /> Expliquer au patient</button>
      <Modal open={open} onClose={() => setOpen(false)} title="Explication pour le patient">
        <div className="space-y-4">
          <div className="flex gap-1 rounded-xl bg-ink-100/70 p-1">
            {(["fr", "ar"] as const).map((l) => (
              <button key={l} onClick={() => run(l)} className={cn("flex-1 rounded-lg py-1.5 text-sm font-semibold", lang === l ? "bg-white text-brand-800 shadow" : "text-ink-500", l === "ar" && "font-arabic")}>
                {l === "fr" ? "Français" : "العربية"}</button>
            ))}
          </div>
          {pending || !res ? (
            <div className="flex items-center justify-center gap-2 py-10 text-sm text-ink-500"><Loader2 className="h-4 w-4 animate-spin" /> Rédaction en cours…</div>
          ) : (
            <>
              <textarea dir={lang === "ar" ? "rtl" : "ltr"} value={res.text} onChange={(e) => setRes({ ...res, text: e.target.value })} rows={12}
                className={cn("input leading-relaxed", lang === "ar" && "font-arabic")} />
              <p className="text-xs text-ink-500">{res.ai ? "Brouillon rédigé par l'IA à partir des actes du plan : relisez et corrigez avant de le remettre." : "Modèle standard (assistant IA non activé)."}</p>
              <div className="flex flex-wrap justify-end gap-2">
                <button className="btn-outline" onClick={() => { navigator.clipboard.writeText(res.text); toast({ kind: "ok", text: "Texte copié" }); }}><Copy className="h-4 w-4" /> Copier</button>
                <button className="btn-outline" onClick={() => { const w = window.open("", "_blank"); if (w) { w.document.write(`<html dir="${lang === "ar" ? "rtl" : "ltr"}"><body style="font:15px/1.7 system-ui;max-width:640px;margin:40px auto;white-space:pre-wrap">${res.text.replace(/</g, "&lt;")}</body></html>`); w.document.close(); w.print(); } }}>
                  <Printer className="h-4 w-4" /> Imprimer</button>
                {phone && <a className="btn-primary" target="_blank" rel="noreferrer" href={waLink(phone, res.text)}><MessageCircle className="h-4 w-4" /> WhatsApp</a>}
              </div>
            </>
          )}
        </div>
      </Modal>
    </>
  );
}
