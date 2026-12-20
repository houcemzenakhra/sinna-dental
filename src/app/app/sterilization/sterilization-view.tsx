"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { FlaskConical, Plus, Printer, ScanLine, ShieldCheck, ShieldX, Camera, PackageCheck, AlertTriangle, MessageCircle, Search } from "lucide-react";
import { FadeIn, Modal, useServerAction } from "@/components/ui";
import { cn, fmtDate, fmtDateTime, fmtTime } from "@/lib/utils";
import { PACK_LABEL, PROGRAMS, type PackState } from "@/lib/steri";
import { waLink } from "@/lib/reminder-text";
import { createCycle, releaseCycle, usePack } from "./actions";

type Cycle = { id: string; cycleNo: number; sterilizer: string; program: string; status: string; indicator: string | null; notes: string | null; createdAt: string;
  releasedAt: string | null; total: number; used: number; exposed: { code: string; patientId: string; name: string; phone: string | null; usedAt: string }[] };
type Pack = { code: string; contents: string; expiresOn: string; cycleNo: number; state: PackState; usedAt: string | null; patient: { id: string; name: string } | null };

const STATE_STYLE: Record<PackState, string> = {
  quarantine: "bg-amber-100 text-amber-800", ready: "bg-brand-100 text-brand-800", used: "bg-ink-100 text-ink-600",
  expired: "bg-coral-50 text-coral-600", recalled: "bg-coral-100 text-coral-700",
};
const CYCLE_STYLE: Record<string, [string, string]> = {
  pending: ["En attente de validation", "bg-amber-100 text-amber-800"],
  passed: ["Conforme", "bg-brand-100 text-brand-800"],
  failed: ["Non conforme", "bg-coral-100 text-coral-700"],
};

export function SterilizationView({ cycles, packs, patientsToday }: { cycles: Cycle[]; packs: Pack[]; patientsToday: { id: string; name: string; time: string }[] }) {
  const [creating, setCreating] = useState(false);
  const [release, setRelease] = useState<Cycle | null>(null);
  const [q, setQ] = useState("");
  const { exec, pending } = useServerAction();
  const ready = packs.filter((p) => p.state === "ready").length;
  const quarantine = packs.filter((p) => p.state === "quarantine").length;
  const expiringSoon = packs.filter((p) => p.state === "ready" && p.expiresOn <= new Date(Date.now() + 14 * 86400_000).toISOString().slice(0, 10)).length;
  const failed = cycles.filter((c) => c.status === "failed" && c.exposed.length > 0);
  const shown = useMemo(() => packs.filter((p) => !q || `${p.code} ${p.contents} ${p.patient?.name ?? ""}`.toLowerCase().includes(q.toLowerCase())).slice(0, 80), [packs, q]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="page-title">Stérilisation & traçabilité</h1>
          <p className="mt-1 text-sm text-ink-500">Chaque cycle d&apos;autoclave, chaque sachet étiqueté, et pour chaque patient la liste des instruments utilisés.</p>
        </div>
        <button onClick={() => setCreating(true)} className="btn-primary"><Plus className="h-4 w-4" /> Nouveau cycle</button>
      </div>

      {failed.length > 0 && (
        <div className="card border-coral-200 bg-coral-50/70 p-5">
          <p className="flex items-center gap-2 font-bold text-coral-700"><AlertTriangle className="h-5 w-5" /> Rappel de patients : cycle non conforme</p>
          {failed.map((c) => (
            <div key={c.id} className="mt-3">
              <p className="text-sm text-coral-800">Cycle n° {c.cycleNo} du {fmtDate(c.createdAt)} ({c.indicator}). Patients traités avec ses sachets :</p>
              <ul className="mt-2 space-y-1.5">
                {c.exposed.map((e) => (
                  <li key={e.code} className="flex items-center justify-between gap-3 rounded-xl bg-white px-3 py-2 text-sm">
                    <span><Link href={`/app/patients/${e.patientId}`} className="font-semibold hover:text-brand-700">{e.name}</Link> · {e.code} · {fmtDateTime(e.usedAt)}</span>
                    {e.phone && <a className="btn-outline h-8 px-2.5" target="_blank" rel="noreferrer" href={waLink(e.phone, "Bonjour, le cabinet souhaite vous revoir pour un contrôle suite à votre dernier soin. Merci de nous rappeler.")}><MessageCircle className="h-4 w-4" /></a>}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-4">
        {[
          { l: "Sachets prêts", v: ready, i: PackageCheck, t: "text-brand-600" },
          { l: "En quarantaine", v: quarantine, i: FlaskConical, t: "text-amber-600" },
          { l: "Périment sous 14 jours", v: expiringSoon, i: AlertTriangle, t: "text-coral-500" },
          { l: "Cycles enregistrés", v: cycles.length, i: ShieldCheck, t: "text-ink-500" },
        ].map((k, i) => (
          <FadeIn key={k.l} delay={i * 0.05} className="card p-5">
            <k.i className={cn("h-5 w-5", k.t)} />
            <p className="mt-3 text-3xl font-extrabold text-ink-950">{k.v}</p>
            <p className="text-sm text-ink-500">{k.l}</p>
          </FadeIn>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div className="card overflow-hidden">
          <div className="border-b border-ink-100 p-4"><h2 className="font-bold text-ink-950">Cycles</h2></div>
          {cycles.length === 0 && <p className="p-10 text-center text-sm text-ink-400">Aucun cycle. Lancez le premier avec « Nouveau cycle ».</p>}
          <div className="divide-y divide-ink-100">
            {cycles.map((c) => (
              <div key={c.id} className="flex flex-col gap-3 p-4 md:flex-row md:items-center">
                <div className="w-24 shrink-0"><p className="text-lg font-extrabold text-ink-950">n° {c.cycleNo}</p><p className="text-xs text-ink-500">{fmtDate(c.createdAt)} {fmtTime(c.createdAt)}</p></div>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-ink-900">{c.sterilizer} · {c.program}</p>
                  <p className="text-sm text-ink-500">{c.total} sachets · {c.used} utilisés{c.indicator ? ` · ${c.indicator}` : ""}</p>
                </div>
                <span className={cn("chip shrink-0", CYCLE_STYLE[c.status]?.[1])}>{CYCLE_STYLE[c.status]?.[0]}</span>
                <div className="flex shrink-0 gap-2">
                  <a href={`/print/steri/${c.id}`} target="_blank" className="btn-ghost h-9 text-xs"><Printer className="h-4 w-4" /> Étiquettes</a>
                  {c.status === "pending" && <button onClick={() => setRelease(c)} className="btn-primary h-9 text-xs"><ShieldCheck className="h-4 w-4" /> Valider</button>}
                </div>
              </div>
            ))}
          </div>
        </div>
        <ScanPanel patientsToday={patientsToday} />
      </div>

      <div className="card overflow-hidden">
        <div className="flex flex-col justify-between gap-3 border-b border-ink-100 p-4 sm:flex-row sm:items-center">
          <h2 className="font-bold text-ink-950">Sachets</h2>
          <div className="relative w-full sm:w-72"><Search className="absolute left-3 top-2.5 h-4 w-4 text-ink-400" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Code, contenu ou patient" className="input pl-9" /></div>
        </div>
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Code</th><th>Contenu</th><th>Cycle</th><th>Péremption</th><th>État</th><th>Patient</th></tr></thead>
            <tbody>
              {shown.map((p) => (
                <tr key={p.code}>
                  <td className="font-mono text-xs font-semibold">{p.code}</td>
                  <td>{p.contents}</td>
                  <td className="text-ink-500">n° {p.cycleNo}</td>
                  <td className="text-ink-500">{fmtDate(p.expiresOn)}</td>
                  <td><span className={cn("chip", STATE_STYLE[p.state])}>{PACK_LABEL[p.state]}</span></td>
                  <td>{p.patient ? <Link className="hover:text-brand-700" href={`/app/patients/${p.patient.id}`}>{p.patient.name}</Link> : <span className="text-ink-300">—</span>}{p.usedAt && <span className="ml-1 text-xs text-ink-400">{fmtDateTime(p.usedAt)}</span>}</td>
                </tr>
              ))}
              {shown.length === 0 && <tr><td colSpan={6} className="py-8 text-center text-ink-400">Aucun sachet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>

      <Modal open={creating} onClose={() => setCreating(false)} title="Nouveau cycle d'autoclave">
        <form className="space-y-3" onSubmit={(e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          exec(() => createCycle({ sterilizer: String(fd.get("sterilizer")), program: String(fd.get("program")), contents: String(fd.get("contents")), shelfDays: Number(fd.get("shelfDays")) }),
            { onDone: (r) => { if (r.ok) { setCreating(false); if (r.id) window.open(`/print/steri/${r.id}`, "_blank"); } } });
        }}>
          <div className="grid gap-3 sm:grid-cols-2">
            <div><label className="label">Autoclave</label><input name="sterilizer" defaultValue="Autoclave classe B" required className="input" /></div>
            <div><label className="label">Programme</label><select name="program" className="input">{PROGRAMS.map((p) => <option key={p}>{p}</option>)}</select></div>
          </div>
          <div><label className="label">Sachets (un par ligne, « 3 x Kit examen » pour plusieurs)</label>
            <textarea name="contents" rows={5} required className="input font-mono text-sm" defaultValue={"4 x Kit examen\n2 x Kit détartrage\nDavier 17\nKit endodontie"} /></div>
          <div><label className="label">Durée de conservation (jours)</label><input name="shelfDays" type="number" min={1} max={365} defaultValue={90} className="input" /></div>
          <p className="text-xs text-ink-500">Les sachets restent en quarantaine jusqu&apos;à la validation du cycle (indicateur chimique ou biologique). Les étiquettes QR s&apos;ouvrent à l&apos;impression.</p>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setCreating(false)} className="btn-ghost">Annuler</button><button disabled={pending} className="btn-primary">Lancer le cycle</button></div>
        </form>
      </Modal>

      <Modal open={!!release} onClose={() => setRelease(null)} title={release ? `Valider le cycle n° ${release.cycleNo}` : ""}>
        {release && (
          <form className="space-y-3" onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const result = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") as "passed" | "failed";
            exec(() => releaseCycle({ id: release.id, result, indicator: String(fd.get("indicator")), notes: String(fd.get("notes")) }), { onDone: (r) => { if (r.ok) setRelease(null); } });
          }}>
            <div><label className="label">Résultat de l&apos;indicateur</label><input name="indicator" required defaultValue="Indicateur chimique classe 6 viré" className="input" /></div>
            <div><label className="label">Observations</label><textarea name="notes" rows={2} className="input" /></div>
            <div className="flex justify-end gap-2">
              <button value="failed" disabled={pending} className="btn-outline text-coral-600"><ShieldX className="h-4 w-4" /> Non conforme</button>
              <button value="passed" disabled={pending} className="btn-primary"><ShieldCheck className="h-4 w-4" /> Conforme, libérer</button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}

/** Chair-side: pick the patient, then scan (camera, USB scanner or typing) to trace a pouch. */
function ScanPanel({ patientsToday }: { patientsToday: { id: string; name: string; time: string }[] }) {
  const [patientId, setPatientId] = useState(patientsToday[0]?.id ?? "");
  const [code, setCode] = useState("");
  const [camera, setCamera] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const { exec, pending } = useServerAction();
  const submit = (raw: string) => { if (patientId && raw.trim()) exec(() => usePack({ scan: raw, patientId }), { onDone: (r) => { if (r.ok) setCode(""); } }); };

  useEffect(() => {
    if (!camera) return;
    const Detector = (window as any).BarcodeDetector;
    if (!Detector) { setCamera(false); alert("Ce navigateur ne lit pas les QR codes : utilisez une douchette USB ou tapez le code."); return; }
    let stream: MediaStream | null = null, stop = false;
    const det = new Detector({ formats: ["qr_code"] });
    navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } }).then(async (s) => {
      stream = s;
      if (video.current) { video.current.srcObject = s; await video.current.play(); }
      while (!stop) {
        try { const found = await det.detect(video.current!); if (found[0]?.rawValue) { stop = true; setCamera(false); setCode(found[0].rawValue); submit(found[0].rawValue); break; } } catch {}
        await new Promise((r) => setTimeout(r, 300));
      }
    }).catch(() => setCamera(false));
    return () => { stop = true; stream?.getTracks().forEach((t) => t.stop()); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [camera]);

  return (
    <div className="card h-fit space-y-3 p-5">
      <h2 className="flex items-center gap-2 font-bold text-ink-950"><ScanLine className="h-5 w-5 text-brand-600" /> Tracer un sachet au fauteuil</h2>
      <div><label className="label">Patient</label>
        <select value={patientId} onChange={(e) => setPatientId(e.target.value)} className="input">
          {patientsToday.length === 0 && <option value="">Aucun patient aujourd&apos;hui</option>}
          {patientsToday.map((p) => <option key={p.id} value={p.id}>{fmtTime(p.time)} · {p.name}</option>)}
        </select></div>
      <form onSubmit={(e) => { e.preventDefault(); submit(code); }} className="flex gap-2">
        <input value={code} onChange={(e) => setCode(e.target.value)} placeholder="C0042-07 ou douchette" className="input font-mono" autoComplete="off" />
        <button disabled={pending || !patientId} className="btn-primary shrink-0">Tracer</button>
      </form>
      <button onClick={() => setCamera(!camera)} disabled={!patientId} className="btn-outline w-full"><Camera className="h-4 w-4" /> {camera ? "Fermer la caméra" : "Scanner avec la caméra"}</button>
      {camera && <motion.video initial={{ opacity: 0 }} animate={{ opacity: 1 }} ref={video} muted playsInline className="aspect-square w-full rounded-xl bg-ink-900 object-cover" />}
      <p className="text-xs text-ink-500">Un sachet en quarantaine, périmé, déjà utilisé ou issu d&apos;un cycle non conforme est refusé.</p>
    </div>
  );
}
