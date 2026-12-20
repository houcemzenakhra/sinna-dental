"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { Sunrise, AlertTriangle, Wallet, ClipboardList, ClipboardCheck, CalendarX2, TrendingUp, MessageCircle, Inbox, Coins, Target, Clock, HandCoins, Printer } from "lucide-react";
import { AnimatedNumber, FadeIn, Stagger, StaggerItem } from "@/components/ui";
import { cn, formatDA, fmtDate, fmtTime, STATUS_LABEL, STATUS_STYLE } from "@/lib/utils";
import { waLink } from "@/lib/reminder-text";
import { RiskBadge } from "@/components/risk";
import type { Risk } from "@/lib/noshow";

type Row = {
  apptId: string; startsAt: string; type: string; status: string; dentist: string | null; color: string | null;
  patientId: string; name: string; firstName: string; phone: string | null; alerts: string[];
  due: number | null; overdue: number | null; pendingValue: number | null; pendingCount: number | null; intake: string | null; lastVisit: string | null; risk: Risk | null;
};

export function HuddleView(p: {
  userName: string; clinic: { name: string; phone: string | null }; today: Row[];
  yesterday: { production: number; collections: number; done: number; no_show: number; from: string } | null;
  acceptance: { accepted: number; refused: number; proposed: number; rate: number | null; valueRate: number | null; acc_value: number; all_value: number } | null;
  unscheduled: { rows: { id: string; first_name: string; last_name: string; phone: string | null; value: number; acts: number; labels: string; since: string }[]; total: number; patients: number } | null;
  overdue: { id: string; patient_id: string; first_name: string; last_name: string; phone: string | null; label: string; amount: number; due_date: string }[];
  bookings: number | null;
}) {
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Bonjour" : hour < 18 ? "Bon après-midi" : "Bonsoir";
  const opportunities = p.today.filter((r) => (r.pendingValue ?? 0) > 0);
  const toCollect = p.today.reduce((a, r) => a + (r.due ?? 0), 0);
  const alerts = p.today.filter((r) => r.alerts.length > 0).length;
  const noIntake = p.today.filter((r) => r.intake !== "hidden" && r.intake !== "submitted").length;
  const kpis = [
    { l: "Rendez-vous aujourd'hui", v: p.today.length, f: "int" as const, i: Clock, t: "from-brand-400 to-brand-700" },
    p.yesterday && { l: `Production du ${fmtDate(p.yesterday.from)}`, v: p.yesterday.production, f: "da" as const, i: TrendingUp, t: "from-mint-300 to-brand-600" },
    p.yesterday && { l: "Encaissé ce jour-là", v: p.yesterday.collections, f: "da" as const, i: Coins, t: "from-brand-300 to-mint-500" },
    p.acceptance && { l: "Acceptation des plans (90 j)", v: p.acceptance.rate ?? 0, f: "pct" as const, i: Target, t: "from-coral-300 to-coral-600" },
  ].filter(Boolean) as { l: string; v: number; f: "int" | "da" | "pct"; i: typeof Clock; t: string }[];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <p className="flex items-center gap-2 text-sm font-semibold text-coral-600"><Sunrise className="h-4 w-4" /> Briefing du jour · 5 minutes avant le premier patient</p>
          <h1 className="page-title mt-1">{hello} Dr {p.userName}</h1>
          <p className="mt-1 text-sm text-ink-500">
            {p.today.length} patient{p.today.length > 1 ? "s" : ""} aujourd&apos;hui
            {alerts > 0 && <> · <b className="text-coral-600">{alerts} alerte{alerts > 1 ? "s" : ""} médicale{alerts > 1 ? "s" : ""}</b></>}
            {toCollect > 0 && <> · {formatDA(toCollect)} de soldes à encaisser</>}
            {opportunities.length > 0 && <> · {opportunities.length} {opportunities.length > 1 ? "patients ont" : "patient a"} des soins acceptés en attente</>}
          </p>
        </div>
        <button onClick={() => window.print()} className="btn-outline print:hidden"><Printer className="h-4 w-4" /> Imprimer</button>
      </div>

      <div className={cn("grid gap-4 sm:grid-cols-2", kpis.length >= 4 && "lg:grid-cols-4")}>
        {kpis.map((k, i) => (
          <FadeIn key={k.l} delay={i * 0.05} className="card relative overflow-hidden p-5">
            <span className={cn("absolute -right-6 -top-6 h-20 w-20 rounded-full bg-gradient-to-br opacity-20 blur-xl", k.t)} />
            <k.i className="h-5 w-5 text-brand-600" />
            <p className="mt-3 text-2xl font-extrabold tabular-nums text-ink-950"><AnimatedNumber value={k.v} format={k.f} /></p>
            <p className="text-sm text-ink-500">{k.l}</p>
          </FadeIn>
        ))}
      </div>

      {(p.bookings || p.overdue.length > 0 || noIntake > 0 || (p.yesterday?.no_show ?? 0) > 0) && (
        <div className="flex flex-wrap gap-2">
          {!!p.bookings && <Link href="/app/booking" className="chip bg-brand-100 px-3 py-1.5 text-sm text-brand-800"><Inbox className="h-4 w-4" /> {p.bookings} demandes de RDV en ligne à confirmer</Link>}
          {p.overdue.length > 0 && <a href="#overdue" className="chip bg-coral-100 px-3 py-1.5 text-sm text-coral-700"><HandCoins className="h-4 w-4" /> {p.overdue.length} échéances en retard</a>}
          {noIntake > 0 && <span className="chip bg-amber-100 px-3 py-1.5 text-sm text-amber-800"><ClipboardList className="h-4 w-4" /> {noIntake} patients sans questionnaire médical</span>}
          {(p.yesterday?.no_show ?? 0) > 0 && <span className="chip bg-ink-100 px-3 py-1.5 text-sm text-ink-600"><CalendarX2 className="h-4 w-4" /> {p.yesterday!.no_show} absents la veille</span>}
        </div>
      )}

      <div className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-ink-100 p-4">
          <h2 className="font-bold text-ink-950">Patients du jour</h2>
          <Link href="/app/agenda" className="text-sm font-semibold text-brand-700 hover:underline">Ouvrir l&apos;agenda</Link>
        </div>
        {p.today.length === 0 && <p className="p-10 text-center text-sm text-ink-400">Aucun rendez-vous aujourd&apos;hui.</p>}
        <Stagger className="divide-y divide-ink-100">
          {p.today.map((r) => (
            <StaggerItem key={r.apptId}>
              <div className="flex flex-col gap-3 p-4 lg:flex-row lg:items-start">
                <div className="flex w-40 shrink-0 items-center gap-3">
                  <span className="h-10 w-1 rounded-full" style={{ background: r.color ?? "#0a8379" }} />
                  <div><p className="text-lg font-bold tabular-nums text-ink-950">{fmtTime(r.startsAt)}</p><p className="truncate text-xs text-ink-500">{r.dentist}</p></div>
                </div>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/app/patients/${r.patientId}`} className="font-semibold text-ink-900 hover:text-brand-700">{r.name}</Link>
                    <span className="text-sm text-ink-500">· {r.type}</span>
                    <span className={cn("chip", STATUS_STYLE[r.status])}>{STATUS_LABEL[r.status]}</span>
                    {!r.lastVisit && <span className="chip bg-mint-100 text-brand-800">Nouveau patient</span>}
                    <RiskBadge risk={r.risk} />
                  </div>
                  {r.alerts.length > 0 && (
                    <p className="flex items-start gap-1.5 text-sm text-coral-700"><AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />{r.alerts.join(" · ")}</p>
                  )}
                  <div className="flex flex-wrap gap-2 text-xs">
                    {r.intake !== "hidden" && (r.intake === "submitted"
                      ? <span className="chip bg-brand-50 text-brand-700"><ClipboardCheck className="h-3 w-3" /> Questionnaire signé</span>
                      : <span className="chip bg-amber-50 text-amber-800"><ClipboardList className="h-3 w-3" /> {r.intake === "pending" ? "Questionnaire envoyé, non rempli" : "Pas de questionnaire"}</span>)}
                    {(r.pendingValue ?? 0) > 0 && <span className="chip bg-coral-50 text-coral-700"><Target className="h-3 w-3" /> {r.pendingCount} soins acceptés à faire · {formatDA(r.pendingValue)}</span>}
                    {r.lastVisit && <span className="chip bg-ink-50 text-ink-500">Dernière visite {fmtDate(r.lastVisit)}</span>}
                  </div>
                </div>
                {r.due !== null && (
                  <div className="shrink-0 text-right">
                    {r.due > 0 ? <p className="flex items-center justify-end gap-1.5 font-bold tabular-nums text-coral-600"><Wallet className="h-4 w-4" />{formatDA(r.due)}</p>
                      : <p className="text-sm text-ink-400">Solde à jour</p>}
                    {(r.overdue ?? 0) > 0 && <p className="text-xs font-semibold text-coral-700">dont {formatDA(r.overdue)} d&apos;échéances en retard</p>}
                  </div>
                )}
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {p.unscheduled && (
          <div className="card overflow-hidden">
            <div className="border-b border-ink-100 p-4">
              <h2 className="font-bold text-ink-950">Soins acceptés non planifiés</h2>
              <p className="text-sm text-ink-500"><b className="text-coral-600">{formatDA(p.unscheduled.total)}</b> chez {p.unscheduled.patients} patients sans prochain rendez-vous.</p>
            </div>
            <div className="divide-y divide-ink-100">
              {p.unscheduled.rows.length === 0 && <p className="p-8 text-center text-sm text-ink-400">Tous les plans acceptés ont un rendez-vous.</p>}
              {p.unscheduled.rows.map((u, i) => (
                <motion.div key={u.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.03 }} className="flex items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    <Link href={`/app/patients/${u.id}`} className="font-semibold text-ink-900 hover:text-brand-700">{u.last_name} {u.first_name}</Link>
                    <p className="truncate text-xs text-ink-500">{u.acts} actes · {u.labels} · accepté le {fmtDate(u.since)}</p>
                  </div>
                  <p className="shrink-0 font-bold tabular-nums text-ink-900">{formatDA(u.value)}</p>
                  {u.phone && <a target="_blank" rel="noreferrer" href={waLink(u.phone, `Bonjour ${u.first_name}, ${p.clinic.name} : il reste des soins prévus dans votre plan de traitement. Quand souhaitez-vous prendre rendez-vous ?`)}
                    className="btn-outline h-8 shrink-0 px-2.5"><MessageCircle className="h-4 w-4" /></a>}
                </motion.div>
              ))}
            </div>
          </div>
        )}
        <div className="space-y-6">
          {p.acceptance && (
            <div className="card p-5">
              <h2 className="font-bold text-ink-950">Acceptation des plans de traitement</h2>
              <p className="text-sm text-ink-500">Plans proposés ces 90 derniers jours.</p>
              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                {[["Acceptés", p.acceptance.accepted, "text-brand-700"], ["Refusés", p.acceptance.refused, "text-ink-500"], ["En attente", p.acceptance.proposed, "text-amber-700"]].map(([l, v, c]) => (
                  <div key={l as string} className="rounded-xl bg-ink-50/70 py-3"><p className={cn("text-2xl font-extrabold", c as string)}>{v}</p><p className="text-xs text-ink-500">{l}</p></div>
                ))}
              </div>
              <div className="mt-4">
                <div className="flex justify-between text-xs text-ink-500"><span>En valeur</span><span>{formatDA(p.acceptance.acc_value)} / {formatDA(p.acceptance.all_value)}</span></div>
                <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-ink-100">
                  <motion.div initial={{ width: 0 }} animate={{ width: `${p.acceptance.valueRate ?? 0}%` }} transition={{ duration: 1 }} className="h-full rounded-full bg-gradient-to-r from-coral-400 to-brand-600" />
                </div>
                {p.acceptance.proposed > 0 && <p className="mt-2 text-xs text-ink-500">Astuce : relancez les {p.acceptance.proposed} plans en attente avec « Expliquer au patient » et proposez un échéancier.</p>}
              </div>
            </div>
          )}
          {p.overdue.length > 0 && (
            <div id="overdue" className="card overflow-hidden">
              <div className="border-b border-ink-100 p-4"><h2 className="font-bold text-ink-950">Échéances en retard</h2></div>
              <div className="divide-y divide-ink-100">
                {p.overdue.map((o) => (
                  <div key={o.id} className="flex items-center gap-3 p-3">
                    <div className="min-w-0 flex-1">
                      <Link href={`/app/patients/${o.patient_id}`} className="font-semibold text-ink-900 hover:text-brand-700">{o.last_name} {o.first_name}</Link>
                      <p className="truncate text-xs text-ink-500">{o.label} · due le {fmtDate(o.due_date)}</p>
                    </div>
                    <p className="shrink-0 font-bold tabular-nums text-coral-600">{formatDA(o.amount)}</p>
                    {o.phone && <a target="_blank" rel="noreferrer" href={waLink(o.phone, `Bonjour ${o.first_name}, ${p.clinic.name} : petit rappel concernant l'échéance de ${formatDA(o.amount)} prévue le ${fmtDate(o.due_date)}. Merci !`)}
                      className="btn-outline h-8 shrink-0 px-2.5"><MessageCircle className="h-4 w-4" /></a>}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
