"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { CalendarClock, Plus, Printer, Wallet, X, CheckCircle2, AlertTriangle } from "lucide-react";
import { Modal, useServerAction } from "@/components/ui";
import { algDateStr, cn, formatDA, fmtDate, PAY_METHOD_LABEL } from "@/lib/utils";
import { installmentState, splitInstallments, type InstState } from "@/lib/installments";
import { cancelPaymentPlan, createPaymentPlan, payInstallment } from "@/app/app/finance/plan-actions";

export type PaymentPlanRec = {
  id: string; label: string; total: number; status: string; createdAt: string;
  installments: { id: string; seq: number; dueDate: string; amount: number; paidAt: string | null; paymentId: string | null }[];
};

const STATE: Record<InstState, [string, string]> = {
  paid: ["Payée", "bg-brand-100 text-brand-800"],
  overdue: ["En retard", "bg-coral-100 text-coral-700"],
  due: ["À encaisser", "bg-amber-100 text-amber-800"],
  upcoming: ["À venir", "bg-ink-100 text-ink-600"],
};

export function PaymentPlans({ patientId, plans, due, treatmentPlans, canWrite }: {
  patientId: string; plans: PaymentPlanRec[]; due: number; treatmentPlans: { id: string; title: string }[]; canWrite: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [pay, setPay] = useState<{ id: string; amount: number } | null>(null);
  const { exec, pending } = useServerAction();
  const today = algDateStr(new Date());
  const [form, setForm] = useState({ label: "Échéancier", total: Math.max(due, 0), deposit: 0, count: 3, everyMonths: 1, firstDate: today, treatmentPlanId: "" });
  const preview = useMemo(() => (form.total >= 1000 && form.deposit < form.total ? splitInstallments(form) : []), [form]);
  const visible = plans.filter((p) => p.status !== "cancelled");

  if (!visible.length && !canWrite) return null;
  return (
    <div className="card p-5">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h3 className="flex items-center gap-2 font-bold text-ink-950"><CalendarClock className="h-4 w-4 text-brand-600" /> Échéanciers</h3>
          <p className="text-sm text-ink-500">Étalez un traitement en plusieurs paiements datés ; les retards remontent au briefing du matin.</p>
        </div>
        {canWrite && <button onClick={() => setOpen(true)} className="btn-outline h-9"><Plus className="h-4 w-4" /> Nouvel échéancier</button>}
      </div>
      <div className="mt-4 space-y-4">
        {visible.length === 0 && <p className="text-sm text-ink-400">Aucun échéancier.</p>}
        {visible.map((pl) => {
          const paid = pl.installments.filter((i) => i.paidAt).reduce((a, i) => a + i.amount, 0);
          const pct = Math.round((paid / pl.total) * 100);
          return (
            <div key={pl.id} className="rounded-xl border border-ink-100 p-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-semibold text-ink-900">{pl.label} {pl.status === "completed" && <span className="chip ml-1 bg-brand-100 text-brand-800"><CheckCircle2 className="h-3 w-3" /> Soldé</span>}</p>
                  <p className="text-xs text-ink-500">{formatDA(paid)} payés sur {formatDA(pl.total)} · créé le {fmtDate(pl.createdAt)}</p>
                </div>
                <div className="flex items-center gap-2">
                  <div className="h-2 w-28 overflow-hidden rounded-full bg-ink-100">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} className="h-full rounded-full bg-gradient-to-r from-mint-400 to-brand-600" />
                  </div>
                  <a href={`/print/schedule/${pl.id}`} target="_blank" className="btn-ghost h-8 text-xs"><Printer className="h-3.5 w-3.5" /> Imprimer</a>
                  {canWrite && pl.status === "active" && (
                    <button onClick={() => { if (confirm("Annuler cet échéancier ? Les paiements déjà reçus restent enregistrés.")) exec(() => cancelPaymentPlan(pl.id)); }} className="btn-ghost h-8 text-xs text-ink-400"><X className="h-3.5 w-3.5" /></button>
                  )}
                </div>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {pl.installments.map((i) => {
                  const st = installmentState(i, today);
                  return (
                    <div key={i.id} className={cn("flex items-center justify-between gap-2 rounded-lg border px-3 py-2", st === "overdue" ? "border-coral-200 bg-coral-50/50" : "border-ink-100")}>
                      <div>
                        <p className="text-sm font-bold tabular-nums text-ink-900">{formatDA(i.amount)}</p>
                        <p className="text-xs text-ink-500">{fmtDate(i.dueDate)}</p>
                      </div>
                      {canWrite && pl.status === "active" && !i.paidAt
                        ? <button onClick={() => setPay({ id: i.id, amount: i.amount })} className={cn("chip cursor-pointer", STATE[st][1])}>{st === "overdue" && <AlertTriangle className="h-3 w-3" />}{STATE[st][0]}</button>
                        : <span className={cn("chip", STATE[st][1])}>{STATE[st][0]}</span>}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="Nouvel échéancier" wide>
        <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); exec(() => createPaymentPlan({ patientId, ...form }), { onDone: (r) => { if (r.ok) setOpen(false); } }); }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Libellé</label><input value={form.label} onChange={(e) => setForm({ ...form, label: e.target.value })} className="input" required /></div>
            <div><label className="label">Plan de traitement lié</label>
              <select value={form.treatmentPlanId} onChange={(e) => { const t = treatmentPlans.find((x) => x.id === e.target.value); setForm({ ...form, treatmentPlanId: e.target.value, label: t ? t.title : form.label }); }} className="input">
                <option value="">—</option>{treatmentPlans.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
              </select></div>
            <div><label className="label">Montant total (DA)</label><input type="number" min={1000} step={100} value={form.total} onChange={(e) => setForm({ ...form, total: Number(e.target.value) })} className="input" />
              {due > 0 && <p className="mt-1 text-xs text-ink-500">Reste à payer actuel : {formatDA(due)}</p>}</div>
            <div><label className="label">Acompte le jour même (DA)</label><input type="number" min={0} step={100} value={form.deposit} onChange={(e) => setForm({ ...form, deposit: Number(e.target.value) })} className="input" /></div>
            <div><label className="label">Nombre d&apos;échéances</label><input type="number" min={1} max={36} value={form.count} onChange={(e) => setForm({ ...form, count: Number(e.target.value) })} className="input" /></div>
            <div className="grid grid-cols-2 gap-3">
              <div><label className="label">Tous les</label>
                <select value={form.everyMonths} onChange={(e) => setForm({ ...form, everyMonths: Number(e.target.value) })} className="input">{[1, 2, 3].map((n) => <option key={n} value={n}>{n} mois</option>)}</select></div>
              <div><label className="label">Première date</label><input type="date" value={form.firstDate} onChange={(e) => setForm({ ...form, firstDate: e.target.value })} className="input" /></div>
            </div>
          </div>
          {preview.length > 0 && (
            <div className="rounded-xl bg-brand-50/60 p-3">
              <p className="label">Aperçu</p>
              <div className="flex flex-wrap gap-2">
                {preview.map((x) => <span key={x.seq} className="chip bg-white text-ink-700">{fmtDate(x.dueDate)} · <b className="tabular-nums">{formatDA(x.amount)}</b></span>)}
              </div>
            </div>
          )}
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setOpen(false)} className="btn-ghost">Annuler</button><button disabled={pending || !preview.length} className="btn-primary">Créer l&apos;échéancier</button></div>
        </form>
      </Modal>

      <Modal open={!!pay} onClose={() => setPay(null)} title={pay ? `Encaisser ${formatDA(pay.amount)}` : ""}>
        {pay && (
          <div className="grid grid-cols-2 gap-2">
            {Object.entries(PAY_METHOD_LABEL).map(([k, l]) => (
              <button key={k} disabled={pending} onClick={() => exec(() => payInstallment(pay.id, k as "cash"), { onDone: (r) => { if (r.ok) setPay(null); } })} className="btn-outline justify-start">
                <Wallet className="h-4 w-4" /> {l}</button>
            ))}
          </div>
        )}
      </Modal>
    </div>
  );
}
