"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { Check, CreditCard, Landmark, Sparkles, Loader2, CheckCircle2, XCircle } from "lucide-react";
import { useServerAction, FadeIn } from "@/components/ui";
import { cn, formatDA, fmtDate } from "@/lib/utils";
import { PLANS, type PlanKey, type Period } from "@/lib/billing";
import { requestManualPayment, startCheckout } from "./actions";

type Inv = { id: string; plan: string; period: string; amount: number; provider: string; status: string; createdAt: string; paidAt: string | null };

const INV_STATUS: Record<string, [string, string]> = {
  paid: ["Payée", "bg-brand-100 text-brand-800"], pending: ["En attente", "bg-amber-100 text-amber-800"],
  awaiting_transfer: ["Virement à vérifier", "bg-sky-100 text-sky-800"], failed: ["Échouée", "bg-coral-100 text-coral-700"],
};
const STATE: Record<string, string> = { active: "Actif", trial: "Essai gratuit", expired: "Expiré" };

export function BillingView(p: { status: string | null; online: boolean; current: { plan: string; state: string; until: string | null }; ccp: { account: string; holder: string }; invoices: Inv[] }) {
  const [period, setPeriod] = useState<Period>("yearly");
  const [chosen, setChosen] = useState<PlanKey>((p.current.plan in PLANS ? p.current.plan : "cabinet") as PlanKey);
  const [method, setMethod] = useState<"edahabia" | "cib">("edahabia");
  const { exec, pending } = useServerAction();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="page-title">Abonnement</h1>
        <p className="mt-1 text-sm text-ink-500">
          Formule actuelle : <b className="text-ink-800">{p.current.plan in PLANS ? PLANS[p.current.plan as PlanKey].name : "Essai"}</b> · {STATE[p.current.state]}
          {p.current.until && <> jusqu&apos;au <b className="text-ink-800">{fmtDate(p.current.until)}</b></>}
        </p>
      </div>
      {p.status === "success" && <p className="flex items-center gap-2 rounded-2xl bg-mint-50 px-4 py-3 text-sm font-semibold text-brand-800"><CheckCircle2 className="h-5 w-5" /> Paiement reçu. L&apos;abonnement est prolongé dès la confirmation de Chargily (quelques secondes).</p>}
      {p.status === "failed" && <p className="flex items-center gap-2 rounded-2xl bg-coral-50 px-4 py-3 text-sm font-semibold text-coral-700"><XCircle className="h-5 w-5" /> Le paiement n&apos;a pas abouti. Aucun montant n&apos;a été débité.</p>}

      <div className="flex justify-center">
        <div className="glass flex gap-1 p-1">
          {(["monthly", "yearly"] as const).map((x) => (
            <button key={x} onClick={() => setPeriod(x)} className={cn("relative rounded-xl px-5 py-2 text-sm font-semibold", period === x ? "text-brand-800" : "text-ink-500")}>
              {period === x && <motion.span layoutId="period" className="absolute inset-0 rounded-xl bg-white shadow-glass" />}
              <span className="relative">{x === "monthly" ? "Mensuel" : <>Annuel <span className="chip ml-1 bg-coral-100 text-coral-700">2 mois offerts</span></>}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        {(Object.keys(PLANS) as PlanKey[]).map((k, i) => {
          const plan = PLANS[k];
          const sel = chosen === k;
          return (
            <FadeIn key={k} delay={i * 0.06}>
              <button onClick={() => setChosen(k)} className={cn("card relative h-full w-full p-6 text-left transition hover:-translate-y-1 hover:shadow-lift", sel && "ring-2 ring-brand-500")}>
                {k === "cabinet" && <span className="chip absolute right-4 top-4 bg-coral-500 text-white"><Sparkles className="h-3 w-3" /> Le plus choisi</span>}
                <p className="text-lg font-bold text-ink-950">{plan.name}</p>
                <p className="text-sm text-ink-500">{plan.seats}</p>
                <p className="mt-4 text-3xl font-extrabold text-ink-950">{formatDA(plan[period])}<span className="text-sm font-medium text-ink-400"> / {period === "yearly" ? "an" : "mois"}</span></p>
                <ul className="mt-4 space-y-2 text-sm text-ink-600">
                  {plan.features.map((f) => <li key={f} className="flex gap-2"><Check className="h-4 w-4 shrink-0 text-brand-600" />{f}</li>)}
                </ul>
              </button>
            </FadeIn>
          );
        })}
      </div>
      <p className="text-xs text-ink-400">* Les SMS sont facturés à part par l&apos;opérateur choisi. Prix TTC en dinars algériens.</p>

      <div className="grid gap-4 lg:grid-cols-2">
        <FadeIn className="card space-y-4 p-6">
          <h2 className="flex items-center gap-2 font-bold text-ink-950"><CreditCard className="h-5 w-5 text-brand-600" /> Payer en ligne</h2>
          <p className="text-sm text-ink-500">Carte Edahabia (Algérie Poste) ou CIB, via Chargily Pay. Activation immédiate.</p>
          <div className="flex gap-2">
            {(["edahabia", "cib"] as const).map((m) => (
              <button key={m} onClick={() => setMethod(m)} className={cn("flex-1 rounded-xl border-2 px-3 py-2.5 text-sm font-semibold transition", method === m ? "border-brand-500 bg-brand-50 text-brand-800" : "border-ink-100 text-ink-600")}>
                {m === "edahabia" ? "Edahabia" : "CIB"}
              </button>
            ))}
          </div>
          <button disabled={pending || !p.online} className="btn-primary w-full"
            onClick={() => exec(() => startCheckout({ plan: chosen, period, method }), { onDone: (r) => { if (r.ok && r.data?.url) window.location.href = r.data.url; } })}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}
            {p.online ? `Payer ${formatDA(PLANS[chosen][period])}` : "Paiement en ligne bientôt disponible"}
          </button>
        </FadeIn>
        <FadeIn delay={0.05} className="card space-y-3 p-6">
          <h2 className="flex items-center gap-2 font-bold text-ink-950"><Landmark className="h-5 w-5 text-brand-600" /> Virement CCP ou bancaire</h2>
          {p.ccp.account
            ? <p className="rounded-xl bg-ink-50 p-3 text-sm text-ink-700">CCP <b className="font-mono">{p.ccp.account}</b>{p.ccp.holder && <> · {p.ccp.holder}</>}<br />Montant : <b>{formatDA(PLANS[chosen][period])}</b></p>
            : <p className="text-sm text-ink-500">Les coordonnées de virement vous sont communiquées par l&apos;équipe Sinna.</p>}
          <form className="flex gap-2" action={(fd) => exec(() => requestManualPayment({ plan: chosen, period, reference: String(fd.get("ref") ?? "") }))}>
            <input name="ref" required minLength={3} maxLength={80} className="input" placeholder="Référence ou n° du reçu de virement" />
            <button className="btn-outline shrink-0" disabled={pending}>J&apos;ai payé</button>
          </form>
        </FadeIn>
      </div>

      {p.invoices.length > 0 && (
        <FadeIn className="card overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Date</th><th>Formule</th><th>Moyen</th><th className="text-right">Montant</th><th>Statut</th></tr></thead>
            <tbody>
              {p.invoices.map((i) => (
                <tr key={i.id}>
                  <td className="text-ink-500">{fmtDate(i.createdAt)}</td>
                  <td className="font-semibold">{PLANS[i.plan as PlanKey]?.name ?? i.plan} · {i.period === "yearly" ? "annuel" : "mensuel"}</td>
                  <td className="capitalize text-ink-500">{i.provider === "transfer" ? "virement" : i.provider}</td>
                  <td className="text-right tabular-nums">{formatDA(i.amount)}</td>
                  <td><span className={cn("chip", INV_STATUS[i.status]?.[1])}>{INV_STATUS[i.status]?.[0] ?? i.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </FadeIn>
      )}
    </div>
  );
}
