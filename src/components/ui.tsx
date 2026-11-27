"use client";

import { createContext, useCallback, useContext, useEffect, useState, useTransition } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CheckCircle2, X, AlertTriangle } from "lucide-react";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";

/* ---------------- Toasts ---------------- */
type Toast = { id: number; kind: "ok" | "err"; text: string };
const ToastCtx = createContext<(t: Omit<Toast, "id">) => void>(() => {});
export const useToast = () => useContext(ToastCtx);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<Toast[]>([]);
  const push = useCallback((t: Omit<Toast, "id">) => {
    const id = Date.now() + Math.random();
    setItems((s) => [...s, { ...t, id }]);
    setTimeout(() => setItems((s) => s.filter((x) => x.id !== id)), 3800);
  }, []);
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div className="pointer-events-none fixed bottom-5 right-5 z-[100] flex flex-col gap-2">
        <AnimatePresence>
          {items.map((t) => (
            <motion.div key={t.id} layout initial={{ opacity: 0, y: 20, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 40 }} transition={{ type: "spring", stiffness: 300, damping: 24 }}
              className={cn("glass-strong pointer-events-auto flex items-center gap-2.5 px-4 py-3 text-sm font-medium",
                t.kind === "ok" ? "text-brand-800" : "text-coral-700")}>
              {t.kind === "ok" ? <CheckCircle2 className="h-5 w-5 text-brand-500" /> : <AlertTriangle className="h-5 w-5 text-coral-500" />}
              {t.text}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastCtx.Provider>
  );
}

/* ---------------- Server action runner ---------------- */
export type Result = { ok: true; message?: string; id?: string; data?: any } | { ok: false; error: string };

export function useServerAction() {
  const toast = useToast();
  const router = useRouter();
  const [pending, start] = useTransition();
  const exec = (fn: () => Promise<Result>, opts?: { success?: string; onDone?: (r: Result) => void }) =>
    start(async () => {
      const r = await fn();
      if (r.ok) {
        toast({ kind: "ok", text: r.message ?? opts?.success ?? "Enregistré" });
        router.refresh();
      } else toast({ kind: "err", text: r.error });
      opts?.onDone?.(r);
    });
  return { pending, exec };
}

/* ---------------- Modal ---------------- */
export function Modal({ open, onClose, title, children, wide }: {
  open: boolean; onClose: () => void; title: string; children: React.ReactNode; wide?: boolean;
}) {
  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <motion.div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-6" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
          <div className="absolute inset-0 bg-ink-950/30 backdrop-blur-sm" onClick={onClose} />
          <motion.div role="dialog" aria-modal aria-label={title}
            initial={{ y: 40, opacity: 0, scale: 0.97 }} animate={{ y: 0, opacity: 1, scale: 1 }} exit={{ y: 30, opacity: 0, scale: 0.98 }}
            transition={{ type: "spring", stiffness: 260, damping: 26 }}
            className={cn("glass-strong relative max-h-[92vh] w-full overflow-y-auto rounded-b-none p-6 sm:rounded-2xl", wide ? "sm:max-w-3xl" : "sm:max-w-lg")}>
            <div className="mb-5 flex items-center justify-between">
              <h3 className="text-lg font-bold text-ink-950">{title}</h3>
              <button onClick={onClose} className="btn-ghost h-8 w-8 p-0" aria-label="Fermer"><X className="h-4 w-4" /></button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/* ---------------- Motion helpers ---------------- */
export function FadeIn({ children, delay = 0, className }: { children: React.ReactNode; delay?: number; className?: string }) {
  return (
    <motion.div className={className} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  );
}

export function Stagger({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div className={className} initial="hidden" animate="show"
      variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06 } } }}>
      {children}
    </motion.div>
  );
}
export function StaggerItem({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <motion.div className={className}
      variants={{ hidden: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0, transition: { type: "spring", stiffness: 160, damping: 20 } } }}>
      {children}
    </motion.div>
  );
}

export function AnimatedNumber({ value, format }: { value: number; format?: "da" | "int" | "pct" }) {
  const [n, setN] = useState(0);
  useEffect(() => {
    let raf = 0;
    const t0 = performance.now();
    const d = 900;
    const tick = (t: number) => {
      const p = Math.min(1, (t - t0) / d);
      setN(value * (1 - Math.pow(1 - p, 3)));
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value]);
  const s = new Intl.NumberFormat("fr-FR").format(Math.round(n)).replace(/ | /g, " ");
  return <>{format === "da" ? `${s} DA` : format === "pct" ? `${Math.round(n)} %` : s}</>;
}
