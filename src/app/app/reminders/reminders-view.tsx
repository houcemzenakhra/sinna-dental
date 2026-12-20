"use client";

import { RiskPanel } from "@/components/risk";
import type { Risk } from "@/lib/noshow";
import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { BellRing, MessageCircle, RefreshCw, Send, CheckCircle2, AlertTriangle, Clock, UserRoundSearch, Settings2, ShieldAlert } from "lucide-react";
import { useServerAction, FadeIn } from "@/components/ui";
import { cn, fmtDate, fmtDateTime, fmtTime } from "@/lib/utils";
import { isMobile, waLink } from "@/lib/reminder-text";
import { generateReminders, logRecall, markReminderSent, retryReminder, saveReminderSettings } from "./actions";

type Upcoming = { id: string; status: string; channel: string; phone: string | null; message: string; error: string | null; startsAt: string; firstName: string; lastName: string; patientId: string };
type Recent = { id: string; kind: string; status: string; channel: string; sentAt: string | null; createdAt: string; firstName: string; lastName: string };
type Recall = { id: string; name: string; phone: string; lastVisit: string; message: string };

const STATUS: Record<string, [string, string]> = {
  sent: ["Envoyé", "bg-brand-100 text-brand-800"],
  manual: ["À envoyer", "bg-amber-100 text-amber-800"],
  pending: ["En cours", "bg-sky-100 text-sky-800"],
  failed: ["Échec", "bg-coral-100 text-coral-700"],
};

type AtRisk = { id: string; startsAt: string; type: string; status: string; name: string; patientId: string; phone: string | null; requested: string | null; risk: Risk };

export function RemindersView(p: {
  sms: boolean; canSettings: boolean; settings: { enabled: boolean; fr: string; ar: string };
  defaults: { fr: string; ar: string }; atRisk: AtRisk[]; upcoming: Upcoming[]; recent: Recent[]; recalls: Recall[];
}) {
  const [tab, setTab] = useState<"risk" | "tomorrow" | "recall" | "history" | "settings">(p.atRisk.length ? "risk" : "tomorrow");
  const { exec, pending } = useServerAction();
  const todo = p.upcoming.filter((r) => r.status !== "sent").length;
  type Tab = "risk" | "tomorrow" | "recall" | "history" | "settings";
  const tabs: { k: Tab; l: string; i: typeof BellRing }[] = [
    { k: "risk", l: `Risque d'absence (${p.atRisk.length})`, i: ShieldAlert },
    { k: "tomorrow", l: `Demain (${p.upcoming.length})`, i: BellRing },
    { k: "recall", l: `Relances 6 mois (${p.recalls.length})`, i: UserRoundSearch },
    { k: "history", l: "Historique", i: Clock },
    ...(p.canSettings ? [{ k: "settings" as const, l: "Réglages", i: Settings2 }] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="page-title">Rappels & SMS</h1>
          <p className="mt-1 text-sm text-ink-500">
            {p.sms ? "Les SMS partent automatiquement chaque jour à 18h pour les rendez-vous du lendemain."
              : "Aucune passerelle SMS n'est branchée : les rappels sont préparés chaque soir et s'envoient en un clic par WhatsApp."}
          </p>
        </div>
        <button disabled={pending} onClick={() => exec(() => generateReminders())} className="btn-primary"><RefreshCw className={cn("h-4 w-4", pending && "animate-spin")} /> Préparer les rappels de demain</button>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { l: "Rendez-vous rappelés demain", v: p.upcoming.length - todo, t: "from-brand-400 to-brand-700" },
          { l: "Rappels restant à envoyer", v: todo, t: "from-amber-300 to-amber-500" },
          { l: "Patients à relancer", v: p.recalls.length, t: "from-coral-400 to-coral-600" },
        ].map((k, i) => (
          <FadeIn key={k.l} delay={i * 0.05} className="card p-5">
            <span className={cn("inline-block h-1.5 w-10 rounded-full bg-gradient-to-r", k.t)} />
            <p className="mt-3 text-3xl font-extrabold text-ink-950">{k.v}</p>
            <p className="text-sm text-ink-500">{k.l}</p>
          </FadeIn>
        ))}
      </div>

      <div className="glass flex gap-1 overflow-x-auto p-1.5">
        {tabs.map((t) => (
          <button key={t.k} onClick={() => setTab(t.k)} className={cn("relative flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition", tab === t.k ? "text-brand-800" : "text-ink-500 hover:text-ink-800")}>
            {tab === t.k && <motion.span layoutId="rtab" className="absolute inset-0 rounded-xl bg-white shadow-glass" />}
            <t.i className="relative h-4 w-4" /><span className="relative">{t.l}</span>
          </button>
        ))}
      </div>

      {tab === "risk" && (
        <div className="space-y-3">
          <p className="text-sm text-ink-500">Rendez-vous des 3 prochains jours les plus exposés à une absence. Une confirmation par WhatsApp la veille divise le risque ; sans réponse, proposez la place à la liste d&apos;attente.</p>
          {p.atRisk.length === 0 && <p className="card p-10 text-center text-sm text-ink-400">Aucun rendez-vous à risque dans les 3 prochains jours.</p>}
          {p.atRisk.map((a) => (
            <div key={a.id} className="card grid gap-3 p-4 md:grid-cols-[220px_1fr]">
              <div>
                <Link href={`/app/patients/${a.patientId}`} className="font-semibold text-ink-900 hover:text-brand-700">{a.name}</Link>
                <p className="text-sm text-ink-500">{fmtDate(a.startsAt)} · {fmtTime(a.startsAt)} · {a.type}</p>
                {a.requested && <p className="mt-1 text-xs text-amber-700">Confirmation demandée le {fmtDateTime(a.requested)}</p>}
                {!a.phone && <p className="mt-1 text-xs text-coral-600">Pas de numéro de téléphone</p>}
              </div>
              <RiskPanel apptId={a.id} risk={a.risk} status={a.status} canWrite />
            </div>
          ))}
        </div>
      )}

      {tab === "tomorrow" && (
        <div className="card divide-y divide-ink-100">
          {p.upcoming.length === 0 && <p className="p-10 text-center text-sm text-ink-400">Aucun rappel préparé pour demain. Cliquez sur « Préparer les rappels de demain ».</p>}
          {p.upcoming.map((r) => (
            <div key={r.id} className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
              <div className="w-20 shrink-0 text-lg font-bold tabular-nums text-brand-700">{fmtTime(r.startsAt)}</div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink-900">{r.lastName} {r.firstName} <span className="text-sm font-normal text-ink-400">· {r.phone}</span></p>
                <p dir="auto" className="mt-0.5 line-clamp-2 text-sm text-ink-500">{r.message}</p>
                {r.error && <p className="mt-1 text-xs text-coral-600">{r.error}</p>}
              </div>
              <span className={cn("chip shrink-0", STATUS[r.status]?.[1])}>{STATUS[r.status]?.[0] ?? r.status}</span>
              <div className="flex shrink-0 gap-2">
                {r.phone && (
                  <a href={waLink(r.phone, r.message)} target="_blank" rel="noopener noreferrer" onClick={() => r.status !== "sent" && exec(() => markReminderSent(r.id))}
                    className="btn h-9 bg-[#25D366] text-xs text-white hover:brightness-95"><MessageCircle className="h-4 w-4" /> WhatsApp</a>
                )}
                {p.sms && r.status !== "sent" && <button disabled={pending} onClick={() => exec(() => retryReminder(r.id))} className="btn-outline h-9 text-xs"><Send className="h-3.5 w-3.5" /> SMS</button>}
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "recall" && (
        <div className="card divide-y divide-ink-100">
          {p.recalls.length === 0 && <p className="p-10 text-center text-sm text-ink-400">Tous vos patients ont été vus il y a moins de 6 mois ou ont un rendez-vous prévu.</p>}
          {p.recalls.map((r) => (
            <div key={r.id} className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink-900">{r.name} <span className="text-sm font-normal text-ink-400">· {r.phone}</span></p>
                <p className="text-sm text-ink-500">Dernière visite : {fmtDate(r.lastVisit)}</p>
              </div>
              {isMobile(r.phone)
                ? <a href={waLink(r.phone, r.message)} target="_blank" rel="noopener noreferrer" onClick={() => exec(() => logRecall(r.id, r.phone, r.message))}
                    className="btn h-9 bg-[#25D366] text-xs text-white hover:brightness-95"><MessageCircle className="h-4 w-4" /> Relancer</a>
                : <span className="chip bg-ink-100 text-ink-500">Fixe : appeler</span>}
            </div>
          ))}
        </div>
      )}

      {tab === "history" && (
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Date</th><th>Patient</th><th>Type</th><th>Canal</th><th>Statut</th></tr></thead>
            <tbody>
              {p.recent.map((r) => (
                <tr key={r.id}>
                  <td className="text-ink-500">{fmtDateTime(r.sentAt ?? r.createdAt)}</td>
                  <td className="font-semibold">{r.lastName} {r.firstName}</td>
                  <td>{r.kind === "recall" ? "Relance" : "Rendez-vous"}</td>
                  <td className="uppercase text-ink-500">{r.channel}</td>
                  <td><span className={cn("chip", STATUS[r.status]?.[1])}>{r.status === "sent" ? <CheckCircle2 className="h-3 w-3" /> : r.status === "failed" ? <AlertTriangle className="h-3 w-3" /> : null}{STATUS[r.status]?.[0]}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "settings" && (
        <form className="card space-y-4 p-6" action={(fd) => exec(() => saveReminderSettings({ enabled: fd.get("enabled") === "on", fr: String(fd.get("fr") ?? ""), ar: String(fd.get("ar") ?? "") }))}>
          <label className="flex items-center gap-2 font-semibold text-ink-800"><input type="checkbox" name="enabled" defaultChecked={p.settings.enabled} className="h-4 w-4" /> Préparer automatiquement les rappels chaque soir</label>
          <p className="text-sm text-ink-500">Variables : <code>{"{prenom}"}</code> <code>{"{nom}"}</code> <code>{"{cabinet}"}</code> <code>{"{date}"}</code> <code>{"{heure}"}</code> <code>{"{tel}"}</code>. Laissez vide pour le texte par défaut. La langue suit la préférence de chaque patient.</p>
          <label className="block"><span className="label">Message en français</span><textarea name="fr" rows={3} maxLength={400} defaultValue={p.settings.fr} placeholder={p.defaults.fr} className="input h-auto py-2" /></label>
          <label className="block"><span className="label">Message en arabe</span><textarea name="ar" dir="rtl" rows={3} maxLength={400} defaultValue={p.settings.ar} placeholder={p.defaults.ar} className="input h-auto py-2 font-arabic" /></label>
          <div className="flex justify-end"><button className="btn-primary" disabled={pending}>Enregistrer</button></div>
        </form>
      )}
    </div>
  );
}
