"use client";

import { useMemo, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  AlertTriangle, Phone, MapPin, Droplet, Pencil, Archive, ArchiveRestore, Plus, Check, X, Printer, FileText,
  Wallet, Stethoscope, CalendarDays, User, ClipboardList, Pill, ScanLine, Activity, NotebookPen,
} from "lucide-react";
import type { Permission } from "@/lib/auth/rbac";
import type { schema } from "@/lib/db/schema-types";
import { PAY_METHOD_LABEL, STATUS_LABEL, STATUS_STYLE, age, cn, formatDA, fmtDate, fmtDateTime, initials } from "@/lib/utils";
import { Modal, useServerAction, AnimatedNumber } from "@/components/ui";
import { Odontogram } from "@/components/odontogram";
import { Imaging, type AttachmentMeta } from "@/components/imaging";
import { IntakeCard, type IntakeMeta } from "@/components/patient/intake-card";
import { PortalCard, type PortalMeta } from "@/components/patient/portal-card";
import { ConventionCard, type ConvOption } from "@/components/patient/convention-card";
import { PerioPanel, type PerioRecord } from "@/components/patient/perio-chart";
import { NotesPanel, type NoteRecord } from "@/components/patient/notes-panel";
import { ExplainPlan } from "@/components/patient/explain-plan";
import { PaymentPlans, type PaymentPlanRec } from "@/components/patient/payment-plans";
import { PatientForm } from "../patient-form";
import { addTreatment, createPlan, createPrescription, setArchived, setPlanStatus, setTreatmentStatus } from "../actions";
import { addPayment } from "../../finance/actions";

type Patient = schema["patients"];
type Props = {
  patient: Patient;
  perms: Permission[];
  teeth: schema["toothRecords"][];
  treatments: schema["treatments"][];
  plans: schema["plans"][];
  payments: schema["payments"][];
  prescriptions: schema["prescriptions"][];
  appointments: schema["appointments"][];
  acts: schema["acts"][];
  balance: { billed: number; paid: number; due: number } | null;
  files: AttachmentMeta[];
  intakes: IntakeMeta[];
  portal: PortalMeta;
  conventions: ConvOption[];
  perio: PerioRecord[];
  notes: NoteRecord[];
  aiOn: boolean;
  paymentPlans: PaymentPlanRec[];
  steri: { code: string; contents: string; usedAt: string; cycleNo: number; cycleStatus: string }[];
};

const PLAN_STATUS: Record<string, [string, string]> = {
  proposed: ["Proposé", "bg-amber-100 text-amber-800"],
  accepted: ["Accepté", "bg-brand-100 text-brand-800"],
  refused: ["Refusé", "bg-ink-100 text-ink-500"],
  completed: ["Terminé", "bg-emerald-100 text-emerald-800"],
};
const T_STATUS: Record<string, [string, string]> = {
  planned: ["Prévu", "bg-ink-100 text-ink-600"],
  in_progress: ["En cours", "bg-sky-100 text-sky-800"],
  done: ["Réalisé", "bg-emerald-100 text-emerald-800"],
  cancelled: ["Annulé", "bg-ink-100 text-ink-400 line-through"],
};

export function PatientView(props: Props) {
  const { patient: p, perms } = props;
  const has = (x: Permission) => perms.includes(x);
  const tabs = [
    { k: "overview", l: "Aperçu", i: User, show: true },
    { k: "chart", l: "Schéma dentaire", i: Stethoscope, show: has("clinical.read") },
    { k: "notes", l: "Notes cliniques", i: NotebookPen, show: has("clinical.read") },
    { k: "perio", l: "Parodontologie", i: Activity, show: has("clinical.read") },
    { k: "imaging", l: "Imagerie", i: ScanLine, show: has("clinical.read") },
    { k: "care", l: "Soins & plans", i: ClipboardList, show: has("clinical.read") },
    { k: "pay", l: "Paiements", i: Wallet, show: has("finance.read") },
    { k: "rx", l: "Ordonnances", i: Pill, show: has("clinical.read") },
  ].filter((t) => t.show);
  const [tab, setTab] = useState(tabs[0].k);
  const [edit, setEdit] = useState(false);
  const { exec, pending } = useServerAction();
  const alerts = [p.allergies && `Allergie : ${p.allergies}`, p.conditions, p.medications].filter(Boolean) as string[];
  const a = age(p.birthDate);

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="glass-strong relative overflow-hidden p-5 md:p-6">
        <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-mint-300/30 blur-3xl" />
        <div className="relative flex flex-col gap-5 md:flex-row md:items-center">
          <span className={cn("grid h-16 w-16 shrink-0 place-items-center rounded-2xl text-xl font-extrabold text-white shadow-lift",
            p.sex === "F" ? "bg-gradient-to-br from-coral-300 to-coral-600" : "bg-gradient-to-br from-brand-400 to-brand-700")}>
            {initials(`${p.firstName} ${p.lastName}`)}
          </span>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-extrabold tracking-tight text-ink-950">{p.lastName.toUpperCase()} {p.firstName}</h1>
              <span className="chip bg-ink-100 text-ink-600">Dossier n° {p.fileNo}</span>
              {p.archived && <span className="chip bg-ink-200 text-ink-600">Archivé</span>}
            </div>
            <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-600">
              <span>{p.sex === "F" ? "Femme" : "Homme"}{a !== null && `, ${a} ans`}</span>
              {p.phone && <a href={`tel:${p.phone}`} className="flex items-center gap-1.5 hover:text-brand-700"><Phone className="h-3.5 w-3.5" />{p.phone}</a>}
              {p.city && <span className="flex items-center gap-1.5"><MapPin className="h-3.5 w-3.5" />{p.city}</span>}
              {p.bloodGroup && <span className="flex items-center gap-1.5"><Droplet className="h-3.5 w-3.5 text-coral-500" />{p.bloodGroup}</span>}
            </div>
            {alerts.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {alerts.map((x) => (
                  <motion.span key={x} initial={{ scale: 0.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="chip bg-coral-100 text-coral-700">
                    <AlertTriangle className="h-3 w-3" />{x}
                  </motion.span>
                ))}
              </div>
            )}
          </div>
          {props.balance && (
            <div className={cn("rounded-2xl px-5 py-3 text-right", props.balance.due > 0 ? "bg-coral-50" : "bg-brand-50")}>
              <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Solde dû</p>
              <p className={cn("text-2xl font-extrabold tabular-nums", props.balance.due > 0 ? "text-coral-600" : "text-brand-700")}>
                <AnimatedNumber value={Math.max(0, props.balance.due)} format="da" />
              </p>
              {props.balance.due < 0 && <p className="text-xs text-brand-700">Avance : {formatDA(-props.balance.due)}</p>}
            </div>
          )}
          <div className="flex gap-2">
            {has("patients.write") && <button onClick={() => setEdit(true)} className="btn-outline"><Pencil className="h-4 w-4" /> Modifier</button>}
            {has("patients.archive") && (
              <button disabled={pending} onClick={() => exec(() => setArchived(p.id, !p.archived))} className="btn-ghost" title={p.archived ? "Restaurer" : "Archiver"}>
                {p.archived ? <ArchiveRestore className="h-4 w-4" /> : <Archive className="h-4 w-4" />}
              </button>
            )}
          </div>
        </div>
      </motion.div>

      <div className="flex gap-1 overflow-x-auto rounded-2xl bg-white/60 p-1 backdrop-blur">
        {tabs.map((t) => (
          <button key={t.k} onClick={() => setTab(t.k)}
            className={cn("relative flex shrink-0 items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold transition", tab === t.k ? "text-brand-800" : "text-ink-500 hover:text-ink-800")}>
            {tab === t.k && <motion.span layoutId="ptab" className="absolute inset-0 rounded-xl bg-white shadow-glass" transition={{ type: "spring", stiffness: 400, damping: 32 }} />}
            <t.i className="relative h-4 w-4" /><span className="relative">{t.l}</span>
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.2 }}>
          {tab === "overview" && <Overview {...props} />}
          {tab === "chart" && <Odontogram patientId={p.id} records={props.teeth} canEdit={has("clinical.write")} />}
          {tab === "notes" && <NotesPanel patientId={p.id} notes={props.notes} canWrite={has("clinical.write")} aiOn={props.aiOn} />}
          {tab === "perio" && <PerioPanel patientId={p.id} records={props.perio} canEdit={has("clinical.write")} />}
          {tab === "imaging" && <Imaging patientId={p.id} files={props.files} canWrite={has("imaging.write")} />}
          {tab === "care" && <Care {...props} />}
          {tab === "pay" && <Payments {...props} />}
          {tab === "rx" && <Prescriptions {...props} />}
        </motion.div>
      </AnimatePresence>

      <Modal open={edit} onClose={() => setEdit(false)} title="Modifier le dossier" wide>
        <PatientForm patient={p} showMedical={has("medical.read")} onDone={() => setEdit(false)} />
      </Modal>
    </div>
  );
}

function Overview({ patient: p, appointments, treatments, perms, intakes, steri, portal, conventions }: Props) {
  const upcoming = appointments.filter((a) => new Date(a.startsAt) >= new Date() && a.status !== "cancelled");
  const past = appointments.filter((a) => new Date(a.startsAt) < new Date()).reverse().slice(0, 5);
  const lastDone = treatments.filter((t) => t.status === "done").slice(0, 5);
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="card p-5">
        <h3 className="mb-3 font-bold text-ink-950">Coordonnées</h3>
        <dl className="space-y-2 text-sm">
          {[["Téléphone", p.phone], ["E-mail", p.email], ["Adresse", p.address], ["Commune", p.city], ["Né(e) le", p.birthDate ? fmtDate(p.birthDate) : null],
            ["Consentement", p.consentAt ? `Recueilli le ${fmtDate(p.consentAt)}` : "Non recueilli"]].map(([k, v]) => (
            <div key={k as string} className="flex justify-between gap-4"><dt className="text-ink-500">{k}</dt><dd className="text-right font-medium text-ink-800">{v || "—"}</dd></div>
          ))}
        </dl>
        {p.notes && <p className="mt-4 rounded-xl bg-ink-50 p-3 text-sm text-ink-700">{p.notes}</p>}
      </div>
      {perms.includes("agenda.read") && (
        <div className="card p-5">
          <h3 className="mb-3 flex items-center gap-2 font-bold text-ink-950"><CalendarDays className="h-4 w-4 text-brand-600" /> Rendez-vous</h3>
          {upcoming.length === 0 && <p className="text-sm text-ink-400">Aucun rendez-vous à venir.</p>}
          <ul className="space-y-2">
            {upcoming.map((a) => (
              <li key={a.id} className="flex items-center justify-between rounded-xl bg-brand-50/60 px-3 py-2 text-sm">
                <span><b>{fmtDateTime(a.startsAt)}</b> · {a.type}</span>
                <span className={cn("chip", STATUS_STYLE[a.status])}>{STATUS_LABEL[a.status]}</span>
              </li>
            ))}
          </ul>
          {past.length > 0 && <p className="mb-2 mt-4 text-xs font-semibold uppercase tracking-wide text-ink-400">Récents</p>}
          <ul className="space-y-1.5">
            {past.map((a) => (
              <li key={a.id} className="flex items-center justify-between text-sm text-ink-600">
                <span>{fmtDate(a.startsAt)} · {a.type}</span><span className={cn("chip", STATUS_STYLE[a.status])}>{STATUS_LABEL[a.status]}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {perms.includes("clinical.read") && (
        <div className="card p-5">
          <h3 className="mb-3 font-bold text-ink-950">Derniers actes</h3>
          {lastDone.length === 0 && <p className="text-sm text-ink-400">Aucun acte réalisé.</p>}
          <ul className="space-y-2">
            {lastDone.map((t) => (
              <li key={t.id} className="flex justify-between gap-3 text-sm">
                <span className="text-ink-700">{t.label}{t.tooth ? ` · ${t.tooth}` : ""}</span>
                <span className="shrink-0 text-ink-400">{fmtDate(t.doneAt)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
      {steri.length > 0 && (
        <div className="card p-5 lg:col-span-3">
          <h3 className="mb-2 font-bold text-ink-950">Traçabilité stérilisation</h3>
          <div className="flex flex-wrap gap-2">
            {steri.map((x) => (
              <span key={x.code} className={cn("chip", x.cycleStatus === "failed" ? "bg-coral-100 text-coral-700" : "bg-ink-50 text-ink-700")} title={`Cycle n° ${x.cycleNo}`}>
                <span className="font-mono">{x.code}</span> · {x.contents} · {fmtDate(x.usedAt)}{x.cycleStatus === "failed" ? " · cycle non conforme" : ""}
              </span>
            ))}
          </div>
        </div>
      )}
      {perms.includes("medical.read") && (
        <IntakeCard patientId={p.id} firstName={p.firstName} phone={p.phone} preferredLang={p.preferredLang} forms={intakes} canSend={perms.includes("patients.write")} />
      )}
      {perms.includes("patients.write") && (
        <PortalCard patientId={p.id} firstName={p.firstName} phone={p.phone} preferredLang={p.preferredLang} portal={portal} canSend />
      )}
      {perms.includes("finance.read") && (
        <ConventionCard patientId={p.id} conventionId={p.conventionId} memberNo={p.memberNo} options={conventions} canEdit={perms.includes("patients.write")} />
      )}
    </div>
  );
}

function Care({ patient: p, treatments, plans, acts, perms }: Props) {
  const canWrite = perms.includes("clinical.write");
  const { exec, pending } = useServerAction();
  const [addFor, setAddFor] = useState<{ planId: string | null; status: "planned" | "done" } | null>(null);
  const [newPlan, setNewPlan] = useState(false);
  const loose = treatments.filter((t) => !t.planId);
  return (
    <div className="space-y-6">
      {canWrite && (
        <div className="flex flex-wrap gap-2">
          <button onClick={() => setAddFor({ planId: null, status: "done" })} className="btn-primary"><Check className="h-4 w-4" /> Acte réalisé</button>
          <button onClick={() => setNewPlan(true)} className="btn-outline"><Plus className="h-4 w-4" /> Nouveau plan de traitement</button>
        </div>
      )}
      {plans.map((pl, i) => {
        const items = treatments.filter((t) => t.planId === pl.id && t.status !== "cancelled");
        const total = items.reduce((s, t) => s + t.price, 0);
        const done = items.filter((t) => t.status === "done").reduce((s, t) => s + t.price, 0);
        const pct = total ? Math.round((done / total) * 100) : 0;
        return (
          <motion.div key={pl.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 bg-gradient-to-r from-brand-50/80 to-transparent p-4">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="font-bold text-ink-950">{pl.title}</h3>
                  <span className={cn("chip", PLAN_STATUS[pl.status]?.[1])}>{PLAN_STATUS[pl.status]?.[0] ?? pl.status}</span>
                </div>
                <p className="mt-0.5 text-xs text-ink-500">Créé le {fmtDate(pl.createdAt)} · Total {formatDA(total)}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="w-32">
                  <div className="h-2 overflow-hidden rounded-full bg-ink-100">
                    <motion.div initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 1, ease: "easeOut" }} className="h-full rounded-full bg-gradient-to-r from-mint-400 to-brand-600" />
                  </div>
                  <p className="mt-1 text-right text-[11px] font-semibold text-ink-500">{pct} % réalisé</p>
                </div>
                <a href={`/print/quote/${pl.id}`} target="_blank" className="btn-ghost h-8 text-xs"><Printer className="h-3.5 w-3.5" /> Devis</a>
                {items.length > 0 && <ExplainPlan planId={pl.id} phone={p.phone} preferredLang={p.preferredLang} />}
                {canWrite && pl.status === "proposed" && (
                  <>
                    <button disabled={pending} onClick={() => exec(() => setPlanStatus(pl.id, "accepted"))} className="btn h-8 bg-brand-100 text-xs text-brand-800">Accepté</button>
                    <button disabled={pending} onClick={() => exec(() => setPlanStatus(pl.id, "refused"))} className="btn-ghost h-8 text-xs">Refusé</button>
                  </>
                )}
                {canWrite && <button onClick={() => setAddFor({ planId: pl.id, status: "planned" })} className="btn-outline h-8 text-xs"><Plus className="h-3.5 w-3.5" /> Acte</button>}
              </div>
            </div>
            <TreatmentTable rows={items} canWrite={canWrite} />
          </motion.div>
        );
      })}
      <div className="card overflow-hidden">
        <div className="border-b border-ink-100 p-4"><h3 className="font-bold text-ink-950">Actes hors plan</h3></div>
        <TreatmentTable rows={loose} canWrite={canWrite} />
      </div>

      <Modal open={!!addFor} onClose={() => setAddFor(null)} title={addFor?.status === "done" ? "Enregistrer un acte réalisé" : "Ajouter un acte au plan"}>
        {addFor && <ActForm patientId={p.id} acts={acts} planId={addFor.planId} status={addFor.status} onDone={() => setAddFor(null)} />}
      </Modal>
      <Modal open={newPlan} onClose={() => setNewPlan(false)} title="Nouveau plan de traitement">
        <form action={(fd) => exec(() => createPlan(p.id, String(fd.get("title") ?? "")), { onDone: (r) => r.ok && setNewPlan(false) })} className="space-y-4">
          <div><label className="label">Intitulé</label><input name="title" required className="input" placeholder="Ex. Réhabilitation prothétique" /></div>
          <button className="btn-primary w-full" disabled={pending}>Créer le plan</button>
        </form>
      </Modal>
    </div>
  );
}

function TreatmentTable({ rows, canWrite }: { rows: Props["treatments"]; canWrite: boolean }) {
  const { exec, pending } = useServerAction();
  if (rows.length === 0) return <p className="p-6 text-center text-sm text-ink-400">Aucun acte.</p>;
  return (
    <table className="table-base">
      <thead><tr><th>Acte</th><th>Dent</th><th>Statut</th><th>Date</th><th className="text-right">Prix</th>{canWrite && <th />}</tr></thead>
      <tbody>
        {rows.map((t) => (
          <tr key={t.id}>
            <td className="font-medium text-ink-800">{t.label}</td>
            <td className="tabular-nums text-ink-500">{t.tooth ?? "—"}</td>
            <td><span className={cn("chip", T_STATUS[t.status][1])}>{T_STATUS[t.status][0]}</span></td>
            <td className="text-ink-500">{fmtDate(t.doneAt ?? t.createdAt)}</td>
            <td className="text-right font-semibold tabular-nums">{formatDA(t.price)}</td>
            {canWrite && (
              <td className="text-right">
                {t.status !== "done" && t.status !== "cancelled" && (
                  <div className="flex justify-end gap-1">
                    <button disabled={pending} onClick={() => exec(() => setTreatmentStatus(t.id, "done"))} className="btn h-7 bg-emerald-50 px-2 text-xs text-emerald-700 hover:bg-emerald-100"><Check className="h-3.5 w-3.5" /> Réalisé</button>
                    <button disabled={pending} onClick={() => exec(() => setTreatmentStatus(t.id, "cancelled"))} className="btn h-7 px-2 text-xs text-ink-400 hover:text-coral-600" aria-label="Annuler"><X className="h-3.5 w-3.5" /></button>
                  </div>
                )}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function ActForm({ patientId, acts, planId, status, onDone }: { patientId: string; acts: Props["acts"]; planId: string | null; status: "planned" | "done"; onDone: () => void }) {
  const { exec, pending } = useServerAction();
  const [q, setQ] = useState("");
  const [actId, setActId] = useState("");
  const act = acts.find((a) => a.id === actId);
  const groups = useMemo(() => {
    const f = acts.filter((a) => `${a.code} ${a.name} ${a.category}`.toLowerCase().includes(q.toLowerCase()));
    return Object.entries(f.reduce<Record<string, typeof acts>>((m, a) => ((m[a.category] ??= []).push(a), m), {}));
  }, [acts, q]);
  return (
    <form className="space-y-4" action={(fd) => exec(() => addTreatment({
      patientId, actId, planId: planId ?? "", status, tooth: (fd.get("tooth") ? Number(fd.get("tooth")) : "") as number | "", price: Number(fd.get("price")), notes: String(fd.get("notes") ?? ""),
    }), { onDone: (r) => r.ok && onDone() })}>
      <input value={q} onChange={(e) => setQ(e.target.value)} className="input" placeholder="Rechercher un acte (ex. composite, couronne)…" />
      <div className="max-h-56 space-y-3 overflow-y-auto rounded-xl border border-ink-100 bg-white/60 p-2">
        {groups.map(([cat, list]) => (
          <div key={cat}>
            <p className="px-2 pb-1 text-[11px] font-bold uppercase tracking-wide text-ink-400">{cat}</p>
            {list.map((a) => (
              <button type="button" key={a.id} onClick={() => setActId(a.id)}
                className={cn("flex w-full items-center justify-between rounded-lg px-2 py-1.5 text-left text-sm transition", actId === a.id ? "bg-brand-500 text-white" : "hover:bg-brand-50")}>
                <span>{a.name}</span><span className="tabular-nums opacity-80">{formatDA(a.price)}</span>
              </button>
            ))}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">Dent (FDI)</label><input name="tooth" type="number" min={11} max={85} className="input" placeholder="Ex. 36" /></div>
        <div><label className="label">Prix (DA)</label><input key={actId} name="price" type="number" min={0} defaultValue={act?.price ?? ""} className="input" /></div>
      </div>
      <div><label className="label">Note</label><input name="notes" maxLength={300} className="input" /></div>
      <button className="btn-primary w-full" disabled={pending || !actId}>{status === "done" ? "Enregistrer l'acte" : "Ajouter au plan"}</button>
    </form>
  );
}

function Payments({ patient: p, payments, balance, perms, paymentPlans, plans }: Props) {
  const [open, setOpen] = useState(false);
  const { exec, pending } = useServerAction();
  return (
    <div className="space-y-6">
      {balance && (
        <div className="grid gap-4 sm:grid-cols-3">
          {[["Soins réalisés", balance.billed, "text-ink-900"], ["Payé", balance.paid, "text-brand-700"], ["Reste à payer", Math.max(0, balance.due), balance.due > 0 ? "text-coral-600" : "text-ink-400"]].map(([l, v, c]) => (
            <div key={l as string} className="card p-5">
              <p className="text-sm text-ink-500">{l}</p>
              <p className={cn("mt-1 text-2xl font-extrabold tabular-nums", c as string)}><AnimatedNumber value={v as number} format="da" /></p>
            </div>
          ))}
        </div>
      )}
      <PaymentPlans patientId={p.id} plans={paymentPlans} due={Math.max(0, balance?.due ?? 0)} canWrite={perms.includes("finance.write")}
        treatmentPlans={plans.filter((x) => x.status !== "refused").map((x) => ({ id: x.id, title: x.title }))} />
      {perms.includes("finance.write") && <button onClick={() => setOpen(true)} className="btn-accent"><Wallet className="h-4 w-4" /> Encaisser un paiement</button>}
      <div className="card overflow-hidden">
        <table className="table-base">
          <thead><tr><th>Reçu</th><th>Date</th><th>Mode</th><th>Note</th><th className="text-right">Montant</th><th /></tr></thead>
          <tbody>
            {payments.map((y) => (
              <tr key={y.id}>
                <td className="tabular-nums text-ink-500">N° {y.receiptNo}</td>
                <td>{fmtDateTime(y.createdAt)}</td>
                <td>{PAY_METHOD_LABEL[y.method]}</td>
                <td className="text-ink-500">{y.note ?? "—"}</td>
                <td className="text-right font-semibold tabular-nums text-brand-700">{formatDA(y.amount)}</td>
                <td className="text-right"><a href={`/print/receipt/${y.id}`} target="_blank" className="btn-ghost h-8 text-xs"><Printer className="h-3.5 w-3.5" /> Reçu</a></td>
              </tr>
            ))}
          </tbody>
        </table>
        {payments.length === 0 && <p className="p-6 text-center text-sm text-ink-400">Aucun paiement.</p>}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Encaisser un paiement">
        <form className="space-y-4" action={(fd) => exec(() => addPayment({
          patientId: p.id, amount: Number(fd.get("amount")), method: String(fd.get("method")) as never, note: String(fd.get("note") ?? ""),
        }), { onDone: (r) => r.ok && setOpen(false) })}>
          <div>
            <label className="label">Montant (DA)</label>
            <input name="amount" type="number" min={1} required autoFocus defaultValue={balance && balance.due > 0 ? balance.due : ""} className="input h-14 text-2xl font-bold" />
          </div>
          <div>
            <label className="label">Mode de paiement</label>
            <div className="grid grid-cols-3 gap-2">
              {Object.entries(PAY_METHOD_LABEL).map(([k, l], i) => (
                <label key={k} className="cursor-pointer">
                  <input type="radio" name="method" value={k} defaultChecked={i === 0} className="peer sr-only" />
                  <span className="block rounded-xl border border-ink-200 px-2 py-2 text-center text-xs font-semibold text-ink-600 transition peer-checked:border-brand-500 peer-checked:bg-brand-50 peer-checked:text-brand-800">{l}</span>
                </label>
              ))}
            </div>
          </div>
          <div><label className="label">Note</label><input name="note" maxLength={200} className="input" placeholder="Ex. 2e versement couronne" /></div>
          <button className="btn-accent w-full" disabled={pending}>Valider l&apos;encaissement</button>
        </form>
      </Modal>
    </div>
  );
}

const RX_TEMPLATES: Record<string, { drug: string; dosage: string; duration: string }[]> = {
  "Après extraction": [
    { drug: "Amoxicilline 1 g", dosage: "1 comprimé matin et soir", duration: "7 jours" },
    { drug: "Paracétamol 1 g", dosage: "1 comprimé toutes les 6 h si douleur", duration: "5 jours" },
    { drug: "Bain de bouche chlorhexidine 0,12 %", dosage: "2 fois par jour, à partir du lendemain", duration: "10 jours" },
  ],
  "Douleur / pulpite": [
    { drug: "Ibuprofène 400 mg", dosage: "1 comprimé 3 fois par jour au repas", duration: "3 jours" },
    { drug: "Paracétamol 1 g", dosage: "1 comprimé si douleur, max 3/jour", duration: "3 jours" },
  ],
  "Allergie pénicilline": [
    { drug: "Clindamycine 300 mg", dosage: "1 gélule 3 fois par jour", duration: "7 jours" },
    { drug: "Paracétamol 1 g", dosage: "1 comprimé si douleur", duration: "5 jours" },
  ],
};

function Prescriptions({ patient: p, prescriptions, perms }: Props) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([{ drug: "", dosage: "", duration: "" }]);
  const [notes, setNotes] = useState("");
  const { exec, pending } = useServerAction();
  return (
    <div className="space-y-6">
      {perms.includes("prescriptions.write") && <button onClick={() => setOpen(true)} className="btn-primary"><FileText className="h-4 w-4" /> Nouvelle ordonnance</button>}
      <div className="grid gap-4 md:grid-cols-2">
        {prescriptions.map((r, i) => (
          <motion.div key={r.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.04 }} className="card p-5">
            <div className="mb-3 flex items-center justify-between">
              <p className="text-sm font-bold text-ink-900">{fmtDate(r.createdAt)}</p>
              <a href={`/print/prescription/${r.id}`} target="_blank" className="btn-ghost h-8 text-xs"><Printer className="h-3.5 w-3.5" /> Imprimer</a>
            </div>
            <ul className="space-y-1.5 text-sm">
              {r.items.map((it, j) => <li key={j}><b className="text-ink-800">{it.drug}</b> <span className="text-ink-500">— {it.dosage}, {it.duration}</span></li>)}
            </ul>
          </motion.div>
        ))}
        {prescriptions.length === 0 && <p className="text-sm text-ink-400">Aucune ordonnance.</p>}
      </div>
      <Modal open={open} onClose={() => setOpen(false)} title="Nouvelle ordonnance" wide>
        <div className="mb-4 flex flex-wrap gap-2">
          {Object.keys(RX_TEMPLATES).map((k) => <button key={k} onClick={() => setItems(RX_TEMPLATES[k])} className="chip bg-mint-100 py-1 text-brand-800 hover:bg-mint-200">{k}</button>)}
        </div>
        <div className="space-y-2">
          {items.map((it, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1.3fr_1.5fr_0.8fr_auto]">
              {(["drug", "dosage", "duration"] as const).map((f) => (
                <input key={f} value={it[f]} onChange={(e) => setItems((x) => x.map((y, j) => (j === i ? { ...y, [f]: e.target.value } : y)))}
                  className="input" placeholder={f === "drug" ? "Médicament" : f === "dosage" ? "Posologie" : "Durée"} />
              ))}
              <button onClick={() => setItems((x) => x.filter((_, j) => j !== i))} className="btn-ghost h-10 w-10 p-0" aria-label="Retirer"><X className="h-4 w-4" /></button>
            </div>
          ))}
        </div>
        <button onClick={() => setItems((x) => [...x, { drug: "", dosage: "", duration: "" }])} className="btn-ghost mt-2 text-xs"><Plus className="h-3.5 w-3.5" /> Ligne</button>
        <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} className="input mt-3" placeholder="Recommandations" />
        <button disabled={pending} className="btn-primary mt-4 w-full"
          onClick={() => exec(() => createPrescription({ patientId: p.id, items: items.filter((x) => x.drug), notes }), {
            onDone: (r) => { if (r.ok) { setOpen(false); setItems([{ drug: "", dosage: "", duration: "" }]); if (r.id) window.open(`/print/prescription/${r.id}`, "_blank"); } },
          })}>
          Enregistrer et imprimer
        </button>
      </Modal>
    </div>
  );
}
