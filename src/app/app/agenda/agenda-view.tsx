"use client";

import { RiskPanel } from "@/components/risk";
import type { Risk } from "@/lib/noshow";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Plus, Phone, CalendarDays, Search, UserRound } from "lucide-react";
import { Modal, useServerAction } from "@/components/ui";
import { STATUS_LABEL, STATUS_STYLE, cn } from "@/lib/utils";
import { createAppointment, findPatients, moveAppointment, setAppointmentStatus } from "./actions";

type Appt = {
  id: string; startsAt: string; endsAt: string; type: string; status: string; chair: number; notes: string | null;
  dentistId: string | null; patientId: string; first: string; last: string; phone: string | null;
  risk?: Risk | null;
};
type Dentist = { id: string; name: string; color: string };

const SLOT_H = 36; // px per 30 minutes
const DAY_NAMES = ["Sam.", "Dim.", "Lun.", "Mar.", "Mer.", "Jeu."];
const TYPES = ["Consultation", "Contrôle", "Détartrage", "Soins conservateurs", "Endodontie", "Extraction", "Prothèse", "Implantologie", "Orthodontie", "Urgence"];

const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const local = (iso: string) => {
  const d = new Date(new Date(iso).getTime() + 3600_000);
  return { date: d.toISOString().slice(0, 10), min: d.getUTCHours() * 60 + d.getUTCMinutes() };
};
const addDays = (date: string, n: number) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export function AgendaView({ weekStart, today, appts, dentists, canWrite, openNew, workStart, workEnd }: {
  weekStart: string; today: string; appts: Appt[]; dentists: Dentist[]; canWrite: boolean; openNew: boolean; workStart: string; workEnd: string;
}) {
  const router = useRouter();
  const { exec } = useServerAction();
  const [filter, setFilter] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ date: string; time: string } | null>(openNew ? { date: today, time: "09:00" } : null);
  const [sel, setSel] = useState<Appt | null>(null);
  const [now, setNow] = useState(() => local(new Date().toISOString()));
  useEffect(() => { const t = setInterval(() => setNow(local(new Date().toISOString())), 60_000); return () => clearInterval(t); }, []);

  const startMin = Math.floor(toMin(workStart) / 60) * 60;
  const endMin = Math.ceil(toMin(workEnd) / 60) * 60;
  const slots = useMemo(() => Array.from({ length: (endMin - startMin) / 30 }, (_, i) => startMin + i * 30), [startMin, endMin]);
  const days = DAY_NAMES.map((n, i) => ({ name: n, date: addDays(weekStart, i) }));
  const dentistById = new Map(dentists.map((d) => [d.id, d]));
  const visible = appts.filter((a) => !filter || a.dentistId === filter);

  const label = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", timeZone: "UTC" });
  const range = `${label.format(new Date(`${days[0].date}T12:00:00Z`))} – ${label.format(new Date(`${days[5].date}T12:00:00Z`))}`;

  return (
    <div className="space-y-5">
      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
        <div>
          <h1 className="page-title">Agenda</h1>
          <p className="mt-1 text-sm capitalize text-ink-500">{range}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center rounded-xl border border-ink-200 bg-white/70">
            <button onClick={() => router.push(`/app/agenda?d=${addDays(weekStart, -7)}`)} className="btn-ghost h-10 w-10 p-0" aria-label="Semaine précédente"><ChevronLeft className="h-4 w-4" /></button>
            <button onClick={() => router.push(`/app/agenda`)} className="btn-ghost h-10 px-3">Aujourd&apos;hui</button>
            <button onClick={() => router.push(`/app/agenda?d=${addDays(weekStart, 7)}`)} className="btn-ghost h-10 w-10 p-0" aria-label="Semaine suivante"><ChevronRight className="h-4 w-4" /></button>
          </div>
          <div className="flex gap-1 rounded-xl bg-white/60 p-1">
            <button onClick={() => setFilter(null)} className={cn("rounded-lg px-3 py-1.5 text-xs font-semibold", !filter ? "bg-white text-ink-900 shadow" : "text-ink-500")}>Tous</button>
            {dentists.map((d) => (
              <button key={d.id} onClick={() => setFilter(d.id)} className={cn("flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold", filter === d.id ? "bg-white text-ink-900 shadow" : "text-ink-500")}>
                <span className="h-2 w-2 rounded-full" style={{ background: d.color }} />{d.name.replace("Dr. ", "Dr ")}
              </button>
            ))}
          </div>
          {canWrite && <button onClick={() => setDraft({ date: today >= days[0].date && today <= days[5].date ? today : days[0].date, time: "09:00" })} className="btn-primary"><Plus className="h-4 w-4" /> Rendez-vous</button>}
        </div>
      </div>

      <div className="card overflow-x-auto">
        <div className="min-w-[860px]">
          <div className="sticky top-0 z-10 grid grid-cols-[64px_repeat(6,1fr)] border-b border-ink-100 bg-white/90 backdrop-blur">
            <div />
            {days.map((d) => {
              const isToday = d.date === today;
              return (
                <div key={d.date} className="px-2 py-3 text-center">
                  <p className={cn("text-xs font-semibold uppercase tracking-wide", isToday ? "text-brand-600" : "text-ink-400")}>{d.name}</p>
                  <p className={cn("mx-auto mt-1 grid h-8 w-8 place-items-center rounded-full text-sm font-bold", isToday ? "bg-gradient-to-br from-brand-500 to-brand-700 text-white shadow-md" : "text-ink-800")}>
                    {Number(d.date.slice(8))}
                  </p>
                </div>
              );
            })}
          </div>
          <div className="relative grid grid-cols-[64px_repeat(6,1fr)] pt-3">
            <div>
              {slots.map((m) => (
                <div key={m} style={{ height: SLOT_H }} className="relative pr-2 text-right text-[11px] font-medium text-ink-400">
                  {m % 60 === 0 && <span className="absolute -top-2 right-2">{hhmm(m)}</span>}
                </div>
              ))}
            </div>
            {days.map((d) => (
              <div key={d.date} className={cn("relative border-l border-ink-100", d.date === today && "bg-mint-50/40")}>
                {slots.map((m) => (
                  <div key={m} style={{ height: SLOT_H }}
                    className={cn("border-t transition-colors", m % 60 === 0 ? "border-ink-100" : "border-dashed border-ink-100/70", canWrite && "cursor-pointer hover:bg-brand-50/70")}
                    onClick={() => canWrite && setDraft({ date: d.date, time: hhmm(m) })}
                    onDragOver={(e) => canWrite && e.preventDefault()}
                    onDrop={(e) => {
                      const id = e.dataTransfer.getData("text/appt");
                      if (id && canWrite) exec(() => moveAppointment(id, d.date, hhmm(m)));
                    }}
                  />
                ))}
                {d.date === today && now.min >= startMin && now.min <= endMin && (
                  <div className="pointer-events-none absolute left-0 right-0 z-20 flex items-center" style={{ top: ((now.min - startMin) / 30) * SLOT_H }}>
                    <span className="-ml-1.5 h-3 w-3 animate-pulse rounded-full bg-coral-500 shadow-[0_0_0_4px_rgba(255,122,107,0.25)]" />
                    <span className="h-0.5 flex-1 bg-coral-500" />
                  </div>
                )}
                {visible.filter((a) => local(a.startsAt).date === d.date).map((a, i) => {
                  const s = local(a.startsAt).min;
                  const e = local(a.endsAt).min;
                  const dent = a.dentistId ? dentistById.get(a.dentistId) : undefined;
                  const dim = a.status === "cancelled" || a.status === "no_show";
                  return (
                    <motion.button
                      key={a.id}
                      initial={{ opacity: 0, scale: 0.9 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ delay: i * 0.02 }}
                      whileHover={{ scale: 1.02, zIndex: 30 }}
                      draggable={canWrite && !["done", "in_chair"].includes(a.status)}
                      onDragStart={(ev) => (ev as unknown as React.DragEvent).dataTransfer.setData("text/appt", a.id)}
                      onClick={() => setSel(a)}
                      className={cn("absolute z-10 overflow-hidden rounded-lg border-l-[3px] bg-white/95 px-2 py-1 text-left shadow-sm ring-1 ring-ink-100 backdrop-blur", dim && "opacity-45")}
                      style={{
                        top: ((s - startMin) / 30) * SLOT_H + 1,
                        height: Math.max(SLOT_H - 2, ((e - s) / 30) * SLOT_H - 2),
                        left: a.chair > 1 ? "50%" : 3, right: a.chair > 1 ? 3 : "50%",
                        borderLeftColor: dent?.color ?? "#0fa394",
                        background: `linear-gradient(135deg, ${(dent?.color ?? "#0fa394")}14, white 70%)`,
                      }}
                    >
                      {a.risk && a.risk.level !== "low" && <span title={`Risque d'absence ${a.risk.score}%`} className={cn("absolute right-1 top-1 h-2 w-2 rounded-full ring-2 ring-white", a.risk.level === "high" ? "bg-coral-500" : "bg-amber-400")} />}
                      <p className="truncate text-[11px] font-bold leading-tight text-ink-900">{a.last} {a.first[0]}.</p>
                      <p className="truncate text-[10px] leading-tight text-ink-500">{hhmm(s)} · {a.type}</p>
                    </motion.button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="text-xs text-ink-400">Fauteuil 1 à gauche, fauteuil 2 à droite de chaque journée. {canWrite && "Glissez un rendez-vous pour le déplacer, cliquez un créneau vide pour en créer un."} Vendredi : fermé.</p>

      <Modal open={!!draft} onClose={() => setDraft(null)} title="Nouveau rendez-vous">
        {draft && <NewAppointment draft={draft} dentists={dentists} onDone={() => setDraft(null)} />}
      </Modal>

      <Modal open={!!sel} onClose={() => setSel(null)} title="Rendez-vous">
        {sel && (
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-700 text-white"><UserRound className="h-6 w-6" /></span>
              <div>
                <Link href={`/app/patients/${sel.patientId}`} className="text-lg font-bold text-ink-950 hover:text-brand-700">{sel.last.toUpperCase()} {sel.first}</Link>
                {sel.phone && <a href={`tel:${sel.phone}`} className="flex items-center gap-1.5 text-sm text-ink-500"><Phone className="h-3.5 w-3.5" />{sel.phone}</a>}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <div className="rounded-xl bg-ink-50 p-3"><p className="text-xs text-ink-500">Quand</p><p className="font-semibold">{new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Algiers" }).format(new Date(sel.startsAt))}</p></div>
              <div className="rounded-xl bg-ink-50 p-3"><p className="text-xs text-ink-500">Motif</p><p className="font-semibold">{sel.type} · F{sel.chair}</p></div>
            </div>
            <RiskPanel apptId={sel.id} risk={sel.risk} status={sel.status} canWrite={canWrite} />
            {sel.notes && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">{sel.notes}</p>}
            <div>
              <p className="label">Statut</p>
              <span className={cn("chip", STATUS_STYLE[sel.status])}>{STATUS_LABEL[sel.status]}</span>
            </div>
            {canWrite && (
              <div className="grid grid-cols-2 gap-2">
                {(["confirmed", "arrived", "in_chair", "done", "no_show", "cancelled"] as const).filter((x) => x !== sel.status).map((x) => (
                  <button key={x} onClick={() => exec(() => setAppointmentStatus(sel.id, x), { onDone: (r) => r.ok && setSel(null) })}
                    className={cn("btn h-10 text-xs", x === "cancelled" || x === "no_show" ? "bg-coral-50 text-coral-700 hover:bg-coral-100" : "bg-brand-50 text-brand-800 hover:bg-brand-100")}>
                    {STATUS_LABEL[x]}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}

function NewAppointment({ draft, dentists, onDone }: { draft: { date: string; time: string }; dentists: Dentist[]; onDone: () => void }) {
  const { exec, pending } = useServerAction();
  const [q, setQ] = useState("");
  const [results, setResults] = useState<{ id: string; firstName: string; lastName: string; phone: string | null; fileNo: number }[]>([]);
  const [patient, setPatient] = useState<(typeof results)[number] | null>(null);
  useEffect(() => {
    if (q.trim().length < 2) { setResults([]); return; }
    const t = setTimeout(async () => setResults(await findPatients(q)), 220);
    return () => clearTimeout(t);
  }, [q]);

  return (
    <form className="space-y-4" action={(fd) => exec(() => createAppointment({
      patientId: patient?.id ?? "", dentistId: String(fd.get("dentistId")), date: String(fd.get("date")), time: String(fd.get("time")),
      duration: Number(fd.get("duration")), type: String(fd.get("type")), chair: Number(fd.get("chair")), notes: String(fd.get("notes") ?? ""),
    }), { onDone: (r) => r.ok && onDone() })}>
      <div>
        <label className="label">Patient</label>
        {patient ? (
          <div className="flex items-center justify-between rounded-xl border border-brand-200 bg-brand-50 px-3 py-2">
            <span className="text-sm font-semibold text-brand-900">{patient.lastName.toUpperCase()} {patient.firstName} <span className="font-normal text-ink-500">· n° {patient.fileNo}</span></span>
            <button type="button" onClick={() => setPatient(null)} className="text-xs font-semibold text-brand-700">Changer</button>
          </div>
        ) : (
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input autoFocus value={q} onChange={(e) => setQ(e.target.value)} className="input pl-9" placeholder="Nom ou téléphone…" />
            {results.length > 0 && (
              <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-ink-100 bg-white shadow-lift">
                {results.map((r) => (
                  <li key={r.id}>
                    <button type="button" onClick={() => setPatient(r)} className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-brand-50">
                      <span className="font-semibold">{r.lastName.toUpperCase()} {r.firstName}</span><span className="text-ink-400">{r.phone}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">Date</label><input name="date" type="date" defaultValue={draft.date} required className="input" /></div>
        <div><label className="label">Heure</label><input name="time" type="time" step={900} defaultValue={draft.time} required className="input" /></div>
        <div>
          <label className="label">Durée</label>
          <select name="duration" defaultValue="30" className="input">{[15, 30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m} min</option>)}</select>
        </div>
        <div><label className="label">Fauteuil</label><select name="chair" className="input"><option value="1">Fauteuil 1</option><option value="2">Fauteuil 2</option></select></div>
        <div>
          <label className="label">Praticien</label>
          <select name="dentistId" className="input">{dentists.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}</select>
        </div>
        <div><label className="label">Motif</label><select name="type" className="input">{TYPES.map((t) => <option key={t}>{t}</option>)}</select></div>
      </div>
      <div><label className="label">Note</label><input name="notes" maxLength={300} className="input" /></div>
      <button className="btn-primary w-full" disabled={pending || !patient}><CalendarDays className="h-4 w-4" /> Planifier</button>
    </form>
  );
}
