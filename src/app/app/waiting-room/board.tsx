"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, LayoutGroup, motion } from "framer-motion";
import { ArrowRight, Clock, AlertTriangle, CheckCircle2, Armchair, DoorOpen, CalendarClock, UserX } from "lucide-react";
import { useServerAction } from "@/components/ui";
import { cn, fmtTime } from "@/lib/utils";
import { setAppointmentStatus } from "../agenda/actions";

type Item = {
  id: string; startsAt: string; type: string; status: string; chair: number; arrivedAt: string | null; patientId: string;
  first: string; last: string; dentist: string | null; color: string | null; hasAlert: boolean;
};

const COLS = [
  { k: "upcoming", t: "À venir", icon: CalendarClock, tone: "from-ink-300 to-ink-500", match: (s: string) => s === "booked" || s === "confirmed" },
  { k: "arrived", t: "En salle d'attente", icon: DoorOpen, tone: "from-amber-300 to-amber-500", match: (s: string) => s === "arrived" },
  { k: "in_chair", t: "Au fauteuil", icon: Armchair, tone: "from-mint-400 to-brand-600", match: (s: string) => s === "in_chair" },
  { k: "done", t: "Terminés", icon: CheckCircle2, tone: "from-emerald-300 to-emerald-600", match: (s: string) => s === "done" },
] as const;

const NEXT: Record<string, { to: "arrived" | "in_chair" | "done"; label: string } | undefined> = {
  booked: { to: "arrived", label: "Arrivé" }, confirmed: { to: "arrived", label: "Arrivé" },
  arrived: { to: "in_chair", label: "Au fauteuil" }, in_chair: { to: "done", label: "Terminer" },
};

function useTick(ms: number) {
  const [, set] = useState(0);
  useEffect(() => { const t = setInterval(() => set((x) => x + 1), ms); return () => clearInterval(t); }, [ms]);
}

export function Board({ items, canWrite }: { items: Item[]; canWrite: boolean }) {
  const router = useRouter();
  const { exec, pending } = useServerAction();
  useTick(30_000);
  useEffect(() => { const t = setInterval(() => router.refresh(), 30_000); return () => clearInterval(t); }, [router]);
  const waitMin = (a: Item) => (a.arrivedAt ? Math.max(0, Math.round((Date.now() - new Date(a.arrivedAt).getTime()) / 60000)) : 0);
  const waiting = items.filter((i) => i.status === "arrived");
  const avg = waiting.length ? Math.round(waiting.reduce((s, a) => s + waitMin(a), 0) / waiting.length) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-3 md:flex-row md:items-end">
        <div>
          <h1 className="page-title">Salle d&apos;attente</h1>
          <p className="mt-1 text-sm text-ink-500">Mise à jour automatique toutes les 30 secondes.</p>
        </div>
        <div className="glass flex items-center gap-3 px-4 py-2.5">
          <span className="relative flex h-3 w-3"><span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-60" /><span className="relative inline-flex h-3 w-3 rounded-full bg-amber-500" /></span>
          <span className="text-sm font-semibold text-ink-700">{waiting.length} en attente · attente moyenne {avg} min</span>
        </div>
      </div>
      <LayoutGroup>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLS.map((c) => {
            const list = items.filter((i) => c.match(i.status));
            return (
              <div key={c.k} className="glass min-h-[300px] p-3">
                <div className="mb-3 flex items-center gap-2 px-1">
                  <span className={`grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br ${c.tone} text-white`}><c.icon className="h-4 w-4" /></span>
                  <h2 className="font-bold text-ink-900">{c.t}</h2>
                  <span className="ml-auto chip bg-white text-ink-600">{list.length}</span>
                </div>
                <div className="space-y-2">
                  <AnimatePresence>
                    {list.map((a) => {
                      const w = waitMin(a);
                      const nx = NEXT[a.status];
                      return (
                        <motion.div key={a.id} layout layoutId={a.id} initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.95 }}
                          transition={{ type: "spring", stiffness: 300, damping: 28 }}
                          className="rounded-xl border border-white bg-white p-3 shadow-sm">
                          <div className="flex items-start justify-between gap-2">
                            <Link href={`/app/patients/${a.patientId}`} className="min-w-0">
                              <p className="truncate font-bold text-ink-900 hover:text-brand-700">{a.last.toUpperCase()} {a.first}</p>
                              <p className="truncate text-xs text-ink-500">{fmtTime(a.startsAt)} · {a.type} · F{a.chair}</p>
                            </Link>
                            {a.hasAlert && <AlertTriangle className="h-4 w-4 shrink-0 text-coral-500" aria-label="Alerte médicale" />}
                          </div>
                          <div className="mt-2 flex items-center justify-between gap-2">
                            <span className="flex items-center gap-1.5 text-xs text-ink-500">
                              <span className="h-2 w-2 rounded-full" style={{ background: a.color ?? "#0fa394" }} />{a.dentist?.replace("Dr. ", "Dr ")}
                            </span>
                            {a.status === "arrived" && (
                              <span className={cn("chip", w > 20 ? "bg-coral-100 text-coral-700" : "bg-amber-100 text-amber-800")}><Clock className="h-3 w-3" />{w} min</span>
                            )}
                          </div>
                          {canWrite && (nx || c.k === "upcoming") && (
                            <div className="mt-2.5 flex gap-1.5">
                              {nx && (
                                <button disabled={pending} onClick={() => exec(() => setAppointmentStatus(a.id, nx.to))} className="btn h-8 flex-1 bg-brand-50 text-xs text-brand-800 hover:bg-brand-100">
                                  {nx.label} <ArrowRight className="h-3.5 w-3.5" />
                                </button>
                              )}
                              {c.k === "upcoming" && (
                                <button disabled={pending} onClick={() => exec(() => setAppointmentStatus(a.id, "no_show"))} className="btn h-8 px-2 text-xs text-ink-400 hover:bg-coral-50 hover:text-coral-600" title="Absent"><UserX className="h-3.5 w-3.5" /></button>
                              )}
                            </div>
                          )}
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                  {list.length === 0 && <p className="py-8 text-center text-xs text-ink-400">—</p>}
                </div>
              </div>
            );
          })}
        </div>
      </LayoutGroup>
    </div>
  );
}
