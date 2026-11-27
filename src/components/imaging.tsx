"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { FileText, ImagePlus, Loader2, Trash2, X, Download, ScanLine, Camera, FileBadge } from "lucide-react";
import { useServerAction, useToast } from "@/components/ui";
import { cn, fmtDate } from "@/lib/utils";
import { deleteAttachment } from "@/app/app/patients/actions";

export type AttachmentMeta = { id: string; kind: string; tooth: number | null; filename: string; mime: string; size: number; note: string | null; createdAt: string };

const KINDS = [
  { k: "xray", l: "Radios", i: ScanLine },
  { k: "photo", l: "Photos", i: Camera },
  { k: "document", l: "Documents", i: FileBadge },
] as const;

const kb = (n: number) => (n > 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} Mo` : `${Math.round(n / 1024)} Ko`);

export function Imaging({ patientId, files, canWrite }: { patientId: string; files: AttachmentMeta[]; canWrite: boolean }) {
  const [filter, setFilter] = useState<string>("all");
  const [open, setOpen] = useState<AttachmentMeta | null>(null);
  const [busy, setBusy] = useState(false);
  const form = useRef<HTMLFormElement>(null);
  const router = useRouter();
  const toast = useToast();
  const { exec, pending } = useServerAction();
  const shown = files.filter((f) => filter === "all" || f.kind === filter);

  async function upload(fd: FormData) {
    const list = (fd.getAll("file") as File[]).filter((f) => f.size > 0);
    if (!list.length) return;
    setBusy(true);
    let ok = 0;
    for (const file of list) {
      const one = new FormData();
      one.set("file", file);
      for (const k of ["kind", "tooth", "note"]) one.set(k, String(fd.get(k) ?? ""));
      const res = await fetch(`/api/patients/${patientId}/files`, { method: "POST", body: one }).catch(() => null);
      const body = await res?.json().catch(() => null);
      if (res?.ok) ok++;
      else toast({ kind: "err", text: `${file.name} : ${body?.error ?? "échec de l'envoi"}` });
    }
    setBusy(false);
    if (ok) { toast({ kind: "ok", text: `${ok} fichier${ok > 1 ? "s" : ""} ajouté${ok > 1 ? "s" : ""}` }); form.current?.reset(); router.refresh(); }
  }

  return (
    <div className="space-y-4">
      {canWrite && (
        <form ref={form} action={upload} className="card grid gap-3 p-5 md:grid-cols-[1fr_auto_auto_1fr_auto] md:items-end">
          <label className="block">
            <span className="label">Fichiers (JPG, PNG, WebP, PDF · 4 Mo max)</span>
            <input name="file" type="file" multiple required accept="image/jpeg,image/png,image/webp,application/pdf" className="input py-2 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1 file:font-semibold file:text-brand-800" />
          </label>
          <label className="block"><span className="label">Type</span>
            <select name="kind" className="input">{KINDS.map((k) => <option key={k.k} value={k.k}>{k.l.slice(0, -1)}</option>)}</select>
          </label>
          <label className="block"><span className="label">Dent</span><input name="tooth" type="number" min={11} max={85} className="input w-24" placeholder="36" /></label>
          <label className="block"><span className="label">Note</span><input name="note" maxLength={200} className="input" placeholder="Rétro-alvéolaire avant endo" /></label>
          <button className="btn-primary" disabled={busy}>{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <ImagePlus className="h-4 w-4" />} Ajouter</button>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {[{ k: "all", l: "Tout", i: FileText }, ...KINDS].map((k) => (
          <button key={k.k} onClick={() => setFilter(k.k)} className={cn("chip h-8 gap-1.5 px-3 transition", filter === k.k ? "bg-brand-600 text-white" : "bg-white/70 text-ink-600 hover:bg-white")}>
            <k.i className="h-3.5 w-3.5" /> {k.l} <span className="opacity-70">{k.k === "all" ? files.length : files.filter((f) => f.kind === k.k).length}</span>
          </button>
        ))}
      </div>

      {shown.length === 0 ? (
        <div className="card grid place-items-center gap-2 p-12 text-center text-ink-400">
          <ScanLine className="h-10 w-10" />
          <p className="font-semibold text-ink-600">Aucun fichier</p>
          <p className="text-sm">Radios rétro-alvéolaires, panoramiques, photos intra-orales, comptes rendus…</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {shown.map((f, i) => (
            <motion.button key={f.id} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: i * 0.03 }}
              onClick={() => (f.mime === "application/pdf" ? window.open(`/api/files/${f.id}`, "_blank") : setOpen(f))}
              className="group card overflow-hidden text-left transition hover:-translate-y-0.5 hover:shadow-lift">
              <div className="relative aspect-square bg-ink-900/90">
                {f.mime.startsWith("image/")
                  // eslint-disable-next-line @next/next/no-img-element
                  ? <img src={`/api/files/${f.id}`} alt={f.filename} loading="lazy" className="h-full w-full object-cover opacity-90 transition group-hover:opacity-100" />
                  : <div className="grid h-full place-items-center bg-coral-50 text-coral-600"><FileText className="h-10 w-10" /></div>}
                {f.tooth && <span className="chip absolute left-2 top-2 bg-white/90 text-brand-800">Dent {f.tooth}</span>}
              </div>
              <div className="p-2.5">
                <p className="truncate text-xs font-semibold text-ink-800">{f.note || f.filename}</p>
                <p className="text-[11px] text-ink-400">{fmtDate(f.createdAt)} · {kb(f.size)}</p>
              </div>
            </motion.button>
          ))}
        </div>
      )}

      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex flex-col bg-ink-950/90 backdrop-blur-sm" onClick={() => setOpen(null)}>
            <div className="flex items-center gap-3 p-4 text-white" onClick={(e) => e.stopPropagation()}>
              <p className="min-w-0 flex-1 truncate text-sm font-semibold">{open.note || open.filename}{open.tooth ? ` · dent ${open.tooth}` : ""} · {fmtDate(open.createdAt)}</p>
              <a href={`/api/files/${open.id}?download=1`} className="btn-ghost h-9 text-white hover:bg-white/10"><Download className="h-4 w-4" /></a>
              {canWrite && <button disabled={pending} onClick={() => exec(() => deleteAttachment(open.id), { onDone: (r) => r.ok && setOpen(null) })} className="btn-ghost h-9 text-coral-300 hover:bg-white/10"><Trash2 className="h-4 w-4" /></button>}
              <button onClick={() => setOpen(null)} className="btn-ghost h-9 text-white hover:bg-white/10" aria-label="Fermer"><X className="h-5 w-5" /></button>
            </div>
            <motion.div initial={{ scale: 0.96 }} animate={{ scale: 1 }} className="flex flex-1 items-center justify-center p-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/files/${open.id}`} alt={open.filename} className="max-h-full max-w-full rounded-xl object-contain shadow-2xl" onClick={(e) => e.stopPropagation()} />
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
