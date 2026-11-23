"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence, LayoutGroup } from "framer-motion";
import { ArrowRight, Plus, Search, Send, PackageCheck, Smile, Inbox, CalendarClock } from "lucide-react";
import { Modal, useServerAction } from "@/components/ui";
import { cn, formatDA, fmtDate } from "@/lib/utils";
import { advanceLabOrder, createLabOrder } from "./actions";
import { findPatients } from "../agenda/actions";

type Order = { id: string; patientId: string; patient: string; lab: string; item: string; tooth: string | null; shade: string | null; dueDate: string | null; cost: number; status: string; createdAt: string };

const COLS = [
  { k: "to_send", t: "À envoyer", icon: Inbox, next: "Envoyer", tone: "from-ink-300 to-ink-500" },
  { k: "sent", t: "Au laboratoire", icon: Send, next: "Reçu", tone: "from-amber-300 to-amber-500" },
  { k: "received", t: "Reçu au cabinet", icon: PackageCheck, next: "Posé", tone: "from-mint-400 to-brand-600" },
  { k: "fitted", t: "Posé", icon: Smile, next: null, tone: "from-emerald-300 to-emerald-600" },
];

export function LabBoard({ orders, canWrite, showCost }: { orders: Order[]; canWrite: boolean; showCost: boolean }) {
  const { exec, pending } = useServerAction();
  const [open, setOpen] = useState(false);
  const today = new Date().toISOString().slice(0, 10);
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between">
        <div><h1 className="page-title">Prothèses & laboratoire</h1><p className="mt-1 text-sm text-ink-500">Suivi des travaux confiés aux laboratoires de prothèse.</p></div>
        {canWrite && <button onClick={() => setOpen(true)} className="btn-primary"><Plus className="h-4 w-4" /> Nouvelle commande</button>}
      </div>
      <LayoutGroup>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {COLS.map((c) => {
            const list = orders.filter((o) => o.status === c.k).slice(0, c.k === "fitted" ? 8 : 100);
            return (
              <div key={c.k} className="glass min-h-[280px] p-3">
                <div className="mb-3 flex items-center gap-2 px-1">
                  <span className={`grid h-8 w-8 place-items-center rounded-lg bg-gradient-to-br ${c.tone} text-white`}><c.icon className="h-4 w-4" /></span>
                  <h2 className="font-bold text-ink-900">{c.t}</h2>
                  <span className="ml-auto chip bg-white text-ink-600">{orders.filter((o) => o.status === c.k).length}</span>
                </div>
                <div className="space-y-2">
                  <AnimatePresence>
                    {list.map((o) => {
                      const late = o.dueDate && o.dueDate < today && o.status !== "fitted" && o.status !== "received";
                      return (
                        <motion.div key={o.id} layout layoutId={o.id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                          className="rounded-xl bg-white p-3 shadow-sm">
                          <p className="font-bold text-ink-900">{o.item}</p>
                          <Link href={`/app/patients/${o.patientId}`} className="text-sm text-ink-600 hover:text-brand-700">{o.patient}</Link>
                          <p className="mt-1 text-xs text-ink-500">{o.lab}{o.tooth && ` · dent ${o.tooth}`}{o.shade && ` · teinte ${o.shade}`}</p>
                          <div className="mt-2 flex items-center justify-between">
                            <span className={cn("chip", late ? "bg-coral-100 text-coral-700" : "bg-ink-100 text-ink-600")}><CalendarClock className="h-3 w-3" />{fmtDate(o.dueDate)}</span>
                            {showCost && <span className="text-xs font-semibold tabular-nums text-ink-500">{formatDA(o.cost)}</span>}
                          </div>
                          {canWrite && c.next && (
                            <button disabled={pending} onClick={() => exec(() => advanceLabOrder(o.id))} className="btn mt-2 h-8 w-full bg-brand-50 text-xs text-brand-800 hover:bg-brand-100">
                              {c.next} <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              </div>
            );
          })}
        </div>
      </LayoutGroup>
      <Modal open={open} onClose={() => setOpen(false)} title="Nouvelle commande laboratoire">
        <LabForm onDone={() => setOpen(false)} />
      </Modal>
    </div>
  );
}

function LabForm({ onDone }: { onDone: () => void }) {
  const { exec, pending } = useServerAction();
  const [q, setQ] = useState("");
  const [res, setRes] = useState<{ id: string; firstName: string; lastName: string }[]>([]);
  const [pt, setPt] = useState<{ id: string; firstName: string; lastName: string } | null>(null);
  useEffect(() => {
    if (q.trim().length < 2) { setRes([]); return; }
    const t = setTimeout(async () => setRes(await findPatients(q)), 220);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <form className="space-y-4" action={(fd) => exec(() => createLabOrder({
      patientId: pt?.id ?? "", lab: String(fd.get("lab")), item: String(fd.get("item")), tooth: String(fd.get("tooth") ?? ""),
      shade: String(fd.get("shade") ?? ""), dueDate: String(fd.get("dueDate") ?? ""), cost: Number(fd.get("cost") || 0),
    }), { onDone: (r) => r.ok && onDone() })}>
      {pt ? (
        <div className="flex justify-between rounded-xl bg-brand-50 px-3 py-2 text-sm font-semibold text-brand-900">{pt.lastName.toUpperCase()} {pt.firstName}<button type="button" onClick={() => setPt(null)} className="text-xs">Changer</button></div>
      ) : (
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input value={q} onChange={(e) => setQ(e.target.value)} className="input pl-9" placeholder="Patient…" autoFocus />
          {res.length > 0 && (
            <ul className="absolute z-10 mt-1 w-full rounded-xl border border-ink-100 bg-white shadow-lift">
              {res.map((r) => <li key={r.id}><button type="button" onClick={() => setPt(r)} className="w-full px-3 py-2 text-left text-sm hover:bg-brand-50">{r.lastName.toUpperCase()} {r.firstName}</button></li>)}
            </ul>
          )}
        </div>
      )}
      <div className="grid grid-cols-2 gap-3">
        <div className="col-span-2"><label className="label">Travail</label>
          <input name="item" list="lab-items" required className="input" placeholder="Couronne zircone" />
          <datalist id="lab-items">{["Couronne céramo-métallique", "Couronne zircone", "Bridge 3 éléments", "Inlay-core", "Prothèse amovible partielle", "Prothèse complète", "Gouttière"].map((x) => <option key={x} value={x} />)}</datalist>
        </div>
        <div className="col-span-2"><label className="label">Laboratoire</label><input name="lab" required className="input" placeholder="Labo Dental Art (Kouba)" /></div>
        <div><label className="label">Dent(s)</label><input name="tooth" className="input" placeholder="36" /></div>
        <div><label className="label">Teinte</label><input name="shade" className="input" placeholder="A2" /></div>
        <div><label className="label">Retour prévu</label><input name="dueDate" type="date" className="input" /></div>
        <div><label className="label">Coût labo (DA)</label><input name="cost" type="number" min={0} className="input" /></div>
      </div>
      <button className="btn-primary w-full" disabled={pending || !pt}>Créer la commande</button>
    </form>
  );
}
