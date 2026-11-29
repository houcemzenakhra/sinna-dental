"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { motion } from "framer-motion";
import { CheckCircle2, ClipboardList, Eraser, Languages, Loader2, ShieldAlert } from "lucide-react";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";
import { INTAKE_UI, TEXT_FIELDS, YES_NO, type Lang } from "@/lib/intake";
import { submitIntake } from "./actions";

export function IntakeForm({ token, open, lang: initial, firstName, clinic }: { token: string; open: boolean; lang: Lang; firstName: string; clinic: string }) {
  const [lang, setLang] = useState<Lang>(initial);
  const t = INTAKE_UI[lang];
  const [yn, setYn] = useState<Record<string, boolean>>({});
  const [consent, setConsent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, start] = useTransition();
  const pad = useSignature();

  function submit(fd: FormData) {
    setError(null);
    if (!consent) return setError(t.needConsent);
    if (!pad.signed) return setError(t.needSign);
    const answers: Record<string, string | boolean> = { ...yn };
    for (const f of TEXT_FIELDS) { const v = String(fd.get(f.key) ?? "").trim(); if (v) answers[f.key] = v; }
    start(async () => {
      const r = await submitIntake({ token, answers, signedName: String(fd.get("signedName") ?? ""), signature: pad.toDataUrl(), consent: true });
      if (r.ok) setDone(true); else setError(r.error ?? "Erreur");
    });
  }

  return (
    <main dir={lang === "ar" ? "rtl" : "ltr"} className={cn("min-h-screen bg-mesh px-4 py-8", lang === "ar" && "font-arabic")}>
      <div className="mx-auto max-w-xl space-y-5">
        <div className="flex items-center justify-between">
          <Logo />
          <button onClick={() => setLang(lang === "fr" ? "ar" : "fr")} className="btn-outline h-9"><Languages className="h-4 w-4" />{lang === "fr" ? "العربية" : "Français"}</button>
        </div>
        {!open ? (
          <div className="glass-strong p-8 text-center"><ShieldAlert className="mx-auto h-10 w-10 text-coral-500" /><p className="mt-3 text-ink-700">{t.expired}</p></div>
        ) : done ? (
          <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="glass-strong p-8 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-brand-500" /><p className="mt-3 text-lg font-semibold text-ink-900">{t.done}</p>
          </motion.div>
        ) : (
          <form action={submit} className="space-y-5">
            <div className="glass-strong p-6">
              <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-brand-600"><ClipboardList className="h-4 w-4" />{t.title} · {clinic}</p>
              <h1 className="mt-1 text-2xl font-bold text-ink-950">{t.hello} {firstName}</h1>
              <p className="mt-2 text-sm text-ink-500">{t.intro}</p>
            </div>
            <div className="glass-strong divide-y divide-ink-100/70">
              {YES_NO.map((q) => (
                <div key={q.key} className="flex items-center justify-between gap-3 px-5 py-3">
                  <span className="text-sm text-ink-800">{q[lang]}</span>
                  <div className="flex shrink-0 gap-1 rounded-xl bg-ink-100/70 p-1" role="radiogroup" aria-label={q[lang]}>
                    {[true, false].map((v) => (
                      <button type="button" key={String(v)} role="radio" aria-checked={yn[q.key] === v} onClick={() => setYn({ ...yn, [q.key]: v })}
                        className={cn("rounded-lg px-3 py-1 text-xs font-semibold transition", yn[q.key] === v ? (v ? "bg-coral-500 text-white" : "bg-white text-brand-800 shadow") : "text-ink-500")}>
                        {v ? t.yes : t.no}
                      </button>
                    ))}
                  </div>
                </div>
              ))}
            </div>
            <div className="glass-strong space-y-3 p-5">
              {TEXT_FIELDS.map((f) => (
                <div key={f.key}><label className="label" htmlFor={f.key}>{f[lang]}</label><textarea id={f.key} name={f.key} rows={2} maxLength={300} className="input" /></div>
              ))}
            </div>
            <div className="glass-strong space-y-3 p-5">
              <label className="flex items-start gap-3 text-sm text-ink-700">
                <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600" />{t.consent}
              </label>
              <div>
                <div className="mb-1.5 flex items-center justify-between"><span className="label mb-0">{t.sign}</span>
                  <button type="button" onClick={pad.clear} className="btn-ghost h-7 text-xs"><Eraser className="h-3.5 w-3.5" />{t.clear}</button></div>
                <canvas ref={pad.ref} aria-label={t.sign} className="h-40 w-full touch-none rounded-xl border-2 border-dashed border-ink-200 bg-white" />
              </div>
              <div><label className="label" htmlFor="signedName">{t.name}</label><input id="signedName" name="signedName" required minLength={3} maxLength={80} className="input" /></div>
              {error && <p role="alert" className="rounded-xl bg-coral-50 px-3 py-2 text-sm text-coral-700">{error}</p>}
              <button disabled={pending} className="btn-primary w-full">{pending && <Loader2 className="h-4 w-4 animate-spin" />}{t.send}</button>
            </div>
          </form>
        )}
      </div>
    </main>
  );
}

/** Minimal pointer-events signature pad: no dependency, works with finger, stylus and mouse. */
function useSignature() {
  const ref = useRef<HTMLCanvasElement>(null);
  const [signed, setSigned] = useState(false);
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    c.width = c.offsetWidth * ratio; c.height = c.offsetHeight * ratio;
    const ctx = c.getContext("2d")!;
    ctx.scale(ratio, ratio); ctx.lineWidth = 2.2; ctx.lineCap = "round"; ctx.lineJoin = "round"; ctx.strokeStyle = "#10544f";
    let drawing = false;
    const pos = (e: PointerEvent) => { const r = c.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] as const; };
    const down = (e: PointerEvent) => { drawing = true; c.setPointerCapture(e.pointerId); const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(x, y); };
    const move = (e: PointerEvent) => { if (!drawing) return; const [x, y] = pos(e); ctx.lineTo(x, y); ctx.stroke(); setSigned(true); };
    const up = () => { drawing = false; };
    c.addEventListener("pointerdown", down); c.addEventListener("pointermove", move); c.addEventListener("pointerup", up); c.addEventListener("pointerleave", up);
    return () => { c.removeEventListener("pointerdown", down); c.removeEventListener("pointermove", move); c.removeEventListener("pointerup", up); c.removeEventListener("pointerleave", up); };
  }, []);
  return {
    ref, signed,
    clear: () => { const c = ref.current; if (c) c.getContext("2d")!.clearRect(0, 0, c.width, c.height); setSigned(false); },
    // Downscale to keep the stored PNG small (≈10–30 KB).
    toDataUrl: () => {
      const c = ref.current!;
      const out = document.createElement("canvas");
      out.width = 480; out.height = Math.round((480 * c.height) / c.width);
      out.getContext("2d")!.drawImage(c, 0, 0, out.width, out.height);
      return out.toDataURL("image/png");
    },
  };
}
