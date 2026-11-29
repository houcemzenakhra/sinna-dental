"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Globe, Hourglass, Inbox, History, Settings2, CalendarPlus, X, MessageCircle, Copy, Phone, Plus, Sparkles, ExternalLink, CheckCircle2 } from "lucide-react";
import { Modal, useServerAction, useToast, FadeIn } from "@/components/ui";
import { algDateStr, cn, fmtDate, fmtDateTime, fmtTime } from "@/lib/utils";
import { waLink } from "@/lib/reminder-text";
import { addToWaitlist, saveBookingSettings, scheduleRequest, setRequestStatus } from "./actions";

type Req = { id: string; kind: string; source: string; firstName: string; lastName: string; phone: string; reason: string | null; startsAt: string | null;
  flexibility: string | null; status: string; patientId: string | null; createdAt: string; handledAt: string | null };
type Tab = "requests" | "waitlist" | "history" | "settings";

const algTime = (iso: string) => new Date(new Date(iso).getTime() + 3600_000).toISOString().slice(11, 16);

export function BookingView(p: {
  appUrl: string; clinicName: string; canSettings: boolean; settings: { enabled: boolean; slug: string; slotMin: number; message: string };
  requests: Req[]; waitlist: Req[]; handled: Req[]; freed: { id: string; startsAt: string; minutes: number }[]; dentists: { id: string; name: string }[];
}) {
  const [tab, setTab] = useState<Tab>(p.requests.length || !p.waitlist.length ? "requests" : "waitlist");
  const [schedule, setSchedule] = useState<{ req: Req; startsAt?: string; minutes?: number } | null>(null);
  const [adding, setAdding] = useState(false);
  const { exec, pending } = useServerAction();
  const toast = useToast();
  const publicUrl = p.settings.slug ? `${p.appUrl || (typeof window !== "undefined" ? window.location.origin : "")}/book/${p.settings.slug}` : "";
  const tabs: { k: Tab; l: string; i: typeof Inbox }[] = [
    { k: "requests", l: `Demandes (${p.requests.length})`, i: Inbox },
    { k: "waitlist", l: `Liste d'attente (${p.waitlist.length})`, i: Hourglass },
    { k: "history", l: "Traitées", i: History },
    ...(p.canSettings ? [{ k: "settings" as const, l: "Page publique", i: Settings2 }] : []),
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="page-title">RDV en ligne & liste d&apos;attente</h1>
          <p className="mt-1 text-sm text-ink-500">Les patients choisissent un créneau libre 24h/24 ; vous confirmez en un clic. Les annulations sont proposées à la liste d&apos;attente.</p>
        </div>
        <div className="flex gap-2">
          {p.settings.enabled && publicUrl && (
            <>
              <button className="btn-outline" onClick={() => { navigator.clipboard.writeText(publicUrl); toast({ kind: "ok", text: "Lien copié : à mettre sur Facebook, Google Maps et Instagram" }); }}>
                <Copy className="h-4 w-4" /> Copier le lien
              </button>
              <a href={publicUrl} target="_blank" rel="noreferrer" className="btn-outline"><ExternalLink className="h-4 w-4" /> Voir la page</a>
            </>
          )}
          <button className="btn-primary" onClick={() => setAdding(true)}><Plus className="h-4 w-4" /> Ajouter à la liste d&apos;attente</button>
        </div>
      </div>

      {!p.settings.enabled && (
        <div className="card flex flex-col items-start gap-3 border-amber-200 bg-amber-50/70 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-amber-900"><Globe className="mr-1.5 inline h-4 w-4" />La page publique de prise de rendez-vous est désactivée. La liste d&apos;attente fonctionne quand même.</p>
          {p.canSettings && <button onClick={() => setTab("settings")} className="btn-outline h-9">Activer</button>}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          { l: "Demandes à confirmer", v: p.requests.filter((r) => r.status === "new").length, t: "from-brand-400 to-brand-700" },
          { l: "Patients en liste d'attente", v: p.waitlist.length, t: "from-coral-400 to-coral-600" },
          { l: "Créneaux libérés cette semaine", v: p.freed.length, t: "from-mint-300 to-brand-500" },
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
            {tab === t.k && <motion.span layoutId="btab" className="absolute inset-0 rounded-xl bg-white shadow-glass" />}
            <t.i className="relative h-4 w-4" /><span className="relative">{t.l}</span>
          </button>
        ))}
      </div>

      {tab === "requests" && (
        <div className="card divide-y divide-ink-100">
          {p.requests.length === 0 && <p className="p-10 text-center text-sm text-ink-400">Aucune demande en attente. Partagez le lien de votre page pour recevoir des réservations.</p>}
          {p.requests.map((r) => (
            <div key={r.id} className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
              <div className="w-44 shrink-0">
                <p className="text-lg font-bold text-brand-700">{r.startsAt ? algTime(r.startsAt) : "—"}</p>
                <p className="text-xs text-ink-500">{r.startsAt ? fmtDate(r.startsAt) : ""}</p>
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-semibold text-ink-900">{r.lastName} {r.firstName} <span className="text-sm font-normal text-ink-400">· {r.phone}</span></p>
                <p className="text-sm text-ink-500">{r.reason || "Motif non précisé"} · reçue {fmtDateTime(r.createdAt)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <a href={waLink(r.phone, `Bonjour ${r.firstName}, ${p.clinicName} : nous avons bien reçu votre demande de rendez-vous.`)} target="_blank" rel="noreferrer" className="btn-outline h-9"><MessageCircle className="h-4 w-4" /></a>
                <button disabled={pending} onClick={() => exec(() => setRequestStatus(r.id, "declined"))} className="btn-ghost h-9 text-coral-600"><X className="h-4 w-4" /> Refuser</button>
                <button disabled={pending} onClick={() => setSchedule({ req: r })} className="btn-primary h-9"><CalendarPlus className="h-4 w-4" /> Confirmer</button>
              </div>
            </div>
          ))}
        </div>
      )}

      {tab === "waitlist" && (
        <div className="grid gap-4 lg:grid-cols-[1fr_320px]">
          <div className="card divide-y divide-ink-100">
            {p.waitlist.length === 0 && <p className="p-10 text-center text-sm text-ink-400">Personne en liste d&apos;attente.</p>}
            {p.waitlist.map((r, i) => (
              <div key={r.id} className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
                <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-coral-100 text-sm font-bold text-coral-700">{i + 1}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink-900">{r.lastName} {r.firstName} <span className="text-sm font-normal text-ink-400">· {r.phone}</span>
                    {r.status === "contacted" && <span className="chip ml-2 bg-sky-100 text-sky-800">Contacté</span>}</p>
                  <p className="text-sm text-ink-500">{[r.reason, r.flexibility && `Dispo : ${r.flexibility}`].filter(Boolean).join(" · ") || "Dès que possible"} · depuis le {fmtDate(r.createdAt)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a href={`tel:${r.phone}`} className="btn-outline h-9"><Phone className="h-4 w-4" /></a>
                  <a href={waLink(r.phone, `Bonjour ${r.firstName}, une place vient de se libérer chez ${p.clinicName}. Êtes-vous disponible ?`)} target="_blank" rel="noreferrer"
                    onClick={() => r.status === "new" && exec(() => setRequestStatus(r.id, "contacted"))} className="btn-outline h-9"><MessageCircle className="h-4 w-4" /> Proposer</a>
                  <button onClick={() => exec(() => setRequestStatus(r.id, "declined"))} className="btn-ghost h-9 text-ink-400"><X className="h-4 w-4" /></button>
                  <button onClick={() => setSchedule({ req: r, startsAt: p.freed[0]?.startsAt, minutes: p.freed[0]?.minutes })} className="btn-primary h-9"><CalendarPlus className="h-4 w-4" /> Planifier</button>
                </div>
              </div>
            ))}
          </div>
          <div className="card h-fit p-5">
            <p className="flex items-center gap-2 font-semibold text-ink-900"><Sparkles className="h-4 w-4 text-coral-500" /> Créneaux libérés</p>
            <p className="mt-1 text-xs text-ink-500">Rendez-vous annulés dans les 7 prochains jours : proposez-les au premier de la liste.</p>
            <div className="mt-3 space-y-2">
              {p.freed.length === 0 && <p className="text-sm text-ink-400">Aucune annulation à venir.</p>}
              {p.freed.map((f) => (
                <button key={f.id} disabled={!p.waitlist.length} onClick={() => p.waitlist[0] && setSchedule({ req: p.waitlist[0], startsAt: f.startsAt, minutes: f.minutes })}
                  className="flex w-full items-center justify-between rounded-xl border border-ink-100 bg-white px-3 py-2 text-left text-sm transition hover:border-brand-300 disabled:opacity-60">
                  <span className="font-semibold text-ink-800">{fmtDate(f.startsAt)} · {fmtTime(f.startsAt)}</span>
                  <span className="text-xs text-ink-400">{f.minutes} min</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "history" && (
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Patient</th><th>Origine</th><th>Créneau</th><th>Statut</th><th>Traitée</th></tr></thead>
            <tbody>
              {p.handled.length === 0 && <tr><td colSpan={5} className="py-8 text-center text-ink-400">Rien pour l&apos;instant.</td></tr>}
              {p.handled.map((r) => (
                <tr key={r.id}>
                  <td className="font-medium">{r.patientId ? <Link className="hover:text-brand-700" href={`/app/patients/${r.patientId}`}>{r.lastName} {r.firstName}</Link> : `${r.lastName} ${r.firstName}`}</td>
                  <td className="text-ink-500">{r.kind === "waitlist" ? "Liste d'attente" : "En ligne"}{r.source === "staff" ? " · accueil" : ""}</td>
                  <td className="tabular-nums text-ink-500">{r.startsAt ? `${fmtDate(r.startsAt)} ${algTime(r.startsAt)}` : "—"}</td>
                  <td><span className={cn("chip", r.status === "booked" ? "bg-brand-100 text-brand-800" : "bg-ink-100 text-ink-500")}>{r.status === "booked" ? "Planifié" : "Refusé"}</span></td>
                  <td className="text-ink-500">{r.handledAt ? fmtDateTime(r.handledAt) : ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {tab === "settings" && p.canSettings && <Settings initial={p.settings} publicUrl={publicUrl} />}

      <Modal open={!!schedule} onClose={() => setSchedule(null)} title={schedule ? `Planifier ${schedule.req.lastName} ${schedule.req.firstName}` : ""}>
        {schedule && (
          <form className="space-y-4" onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            exec(() => scheduleRequest({ id: schedule.req.id, date: String(fd.get("date")), time: String(fd.get("time")), duration: Number(fd.get("duration")),
              dentistId: String(fd.get("dentistId") ?? ""), type: String(fd.get("type")) }), { onDone: (r) => { if (r.ok) setSchedule(null); } });
          }}>
            {schedule.req.reason && <p className="rounded-xl bg-ink-50 px-3 py-2 text-sm text-ink-600">Motif : {schedule.req.reason}</p>}
            <div className="grid gap-3 sm:grid-cols-2">
              <div><label className="label">Date</label><input name="date" type="date" required className="input"
                defaultValue={(schedule.startsAt ?? schedule.req.startsAt) ? algDateStr(new Date(schedule.startsAt ?? schedule.req.startsAt!)) : algDateStr(new Date(Date.now() + 86400_000))} /></div>
              <div><label className="label">Heure</label><input name="time" type="time" required className="input" step={300}
                defaultValue={(schedule.startsAt ?? schedule.req.startsAt) ? algTime(schedule.startsAt ?? schedule.req.startsAt!) : "09:00"} /></div>
              <div><label className="label">Durée (min)</label><input name="duration" type="number" min={10} max={240} step={5} defaultValue={schedule.minutes ?? 30} className="input" /></div>
              <div><label className="label">Praticien</label>
                <select name="dentistId" className="input" defaultValue=""><option value="">Premier praticien libre</option>{p.dentists.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select></div>
            </div>
            <div><label className="label">Type</label><input name="type" defaultValue={schedule.req.reason?.slice(0, 60) || "Consultation"} className="input" /></div>
            <p className="text-xs text-ink-500">Le dossier patient est retrouvé par son numéro de téléphone, ou créé automatiquement.</p>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setSchedule(null)} className="btn-ghost">Annuler</button>
              <button disabled={pending} className="btn-primary"><CheckCircle2 className="h-4 w-4" /> Confirmer le rendez-vous</button>
            </div>
          </form>
        )}
      </Modal>

      <Modal open={adding} onClose={() => setAdding(false)} title="Ajouter à la liste d'attente">
        <form className="space-y-3" onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          exec(() => addToWaitlist({ firstName: String(fd.get("firstName")), lastName: String(fd.get("lastName")), phone: String(fd.get("phone")),
            reason: String(fd.get("reason")), flexibility: String(fd.get("flexibility")) }), { onDone: (r) => { if (r.ok) { setAdding(false); setTab("waitlist"); } } });
        }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Prénom</label><input name="firstName" required className="input" /></div>
            <div><label className="label">Nom</label><input name="lastName" required className="input" /></div>
          </div>
          <div><label className="label">Mobile</label><input name="phone" required placeholder="0550 12 34 56" className="input" /></div>
          <div><label className="label">Motif</label><input name="reason" className="input" /></div>
          <div><label className="label">Disponibilités</label><input name="flexibility" placeholder="Les matins, le samedi…" className="input" /></div>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setAdding(false)} className="btn-ghost">Annuler</button><button disabled={pending} className="btn-primary">Ajouter</button></div>
        </form>
      </Modal>
    </div>
  );
}

function Settings({ initial, publicUrl }: { initial: { enabled: boolean; slug: string; slotMin: number; message: string }; publicUrl: string }) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const { exec, pending } = useServerAction();
  return (
    <form className="card max-w-2xl space-y-4 p-6" onSubmit={(e) => {
      e.preventDefault();
      const fd = new FormData(e.currentTarget);
      exec(() => saveBookingSettings({ enabled, slug: String(fd.get("slug")), slotMin: Number(fd.get("slotMin")), message: String(fd.get("message")) }));
    }}>
      <label className="flex items-center justify-between gap-4 rounded-xl border border-ink-100 p-4">
        <span><span className="block font-semibold text-ink-900">Page publique de réservation</span>
          <span className="text-sm text-ink-500">Seuls les horaires libres sont visibles, jamais les noms des autres patients.</span></span>
        <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="h-5 w-5 accent-brand-600" />
      </label>
      <div><label className="label">Adresse de la page</label>
        <div className="flex items-center gap-2"><span className="text-sm text-ink-400">/book/</span><input name="slug" defaultValue={initial.slug} required className="input" placeholder="dr-benali-alger" /></div>
        {publicUrl && <p className="mt-1 text-xs text-ink-500">{publicUrl}</p>}</div>
      <div><label className="label">Durée d&apos;un créneau</label>
        <select name="slotMin" defaultValue={initial.slotMin} className="input">{[15, 20, 30, 45, 60].map((n) => <option key={n} value={n}>{n} minutes</option>)}</select></div>
      <div><label className="label">Message affiché aux patients</label><textarea name="message" rows={2} maxLength={240} defaultValue={initial.message} className="input" /></div>
      <div className="flex justify-end"><button disabled={pending} className="btn-primary">Enregistrer</button></div>
    </form>
  );
}
