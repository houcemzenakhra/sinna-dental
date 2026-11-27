"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Download, FileSpreadsheet, Upload, CheckCircle2, AlertTriangle, Loader2 } from "lucide-react";
import { useServerAction } from "@/components/ui";
import { cn } from "@/lib/utils";
import { IMPORT_FIELDS, MAX_IMPORT_ROWS, TEMPLATE_CSV, guessMapping, mapRow, parseCsv, type ImportField, type Mapping } from "@/lib/import";
import { importPatients } from "./actions";

export function Importer() {
  const [name, setName] = useState("");
  const [table, setTable] = useState<unknown[][]>([]);
  const [hasHeader, setHasHeader] = useState(true);
  const [mapping, setMapping] = useState<Mapping>({});
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ created: number; skipped: number } | null>(null);
  const { exec, pending } = useServerAction();
  const router = useRouter();

  const headers = useMemo(() => (table[0] ?? []).map((h, i) => (hasHeader ? String(h ?? `Colonne ${i + 1}`) : `Colonne ${i + 1}`)), [table, hasHeader]);
  const body = hasHeader ? table.slice(1) : table;
  const mapped = useMemo(() => body.map((r) => mapRow(r, mapping)), [body, mapping]);
  const valid = mapped.filter((m) => m.row).map((m) => m.row!);
  const invalid = mapped.length - valid.length;

  async function onFile(f: File | undefined) {
    if (!f) return;
    setError(""); setResult(null); setReading(true); setName(f.name);
    try {
      let rows: unknown[][];
      if (/\.xlsx$/i.test(f.name)) {
        const { default: readXlsxFile } = await import("read-excel-file");
        rows = (await readXlsxFile(f)) as unknown[][];
      } else if (/\.(csv|txt)$/i.test(f.name)) {
        const buf = await f.arrayBuffer();
        let text = new TextDecoder("utf-8", { fatal: false }).decode(buf);
        if (text.includes("�")) text = new TextDecoder("windows-1252").decode(buf); // old Excel CSV exports
        rows = parseCsv(text);
      } else throw new Error("Format non pris en charge : utilisez .xlsx ou .csv (les anciens .xls doivent être réenregistrés en .xlsx).");
      if (rows.length < 1) throw new Error("Le fichier est vide.");
      setTable(rows);
      setMapping(guessMapping((rows[0] ?? []).map(String)));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Lecture impossible");
      setTable([]);
    } finally { setReading(false); }
  }

  const template = () => {
    const url = URL.createObjectURL(new Blob([TEMPLATE_CSV], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a"); a.href = url; a.download = "modele-import-patients.csv"; a.click(); URL.revokeObjectURL(url);
  };

  if (result) {
    return (
      <motion.div initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} className="card grid place-items-center gap-3 p-12 text-center">
        <CheckCircle2 className="h-12 w-12 text-brand-600" />
        <p className="text-xl font-bold text-ink-950">{result.created} patients importés</p>
        {result.skipped > 0 && <p className="text-sm text-ink-500">{result.skipped} lignes ignorées car le patient existait déjà (même nom et téléphone ou date de naissance).</p>}
        <div className="mt-2 flex gap-2">
          <button onClick={() => { setResult(null); setTable([]); setName(""); }} className="btn-outline">Importer un autre fichier</button>
          <button onClick={() => router.push("/app/patients")} className="btn-primary">Voir les patients</button>
        </div>
      </motion.div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 md:grid-cols-[1fr_auto]">
        <label className={cn("card flex cursor-pointer items-center gap-4 border-2 border-dashed border-brand-200 p-6 transition hover:border-brand-400 hover:bg-white", reading && "opacity-60")}>
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-50 text-brand-700">{reading ? <Loader2 className="h-6 w-6 animate-spin" /> : <Upload className="h-6 w-6" />}</span>
          <span>
            <span className="block font-bold text-ink-900">{name || "Choisir un fichier .xlsx ou .csv"}</span>
            <span className="text-sm text-ink-500">{table.length ? `${body.length} lignes détectées` : `Jusqu'à ${MAX_IMPORT_ROWS} patients par fichier`}</span>
          </span>
          <input type="file" accept=".xlsx,.csv,.txt" className="sr-only" onChange={(e) => onFile(e.target.files?.[0])} />
        </label>
        <button onClick={template} className="btn-outline h-auto"><Download className="h-4 w-4" /> Modèle CSV</button>
      </div>
      {error && <p className="rounded-xl bg-coral-50 px-4 py-3 text-sm font-medium text-coral-700">{error}</p>}

      {table.length > 0 && (
        <>
          <div className="card p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 font-bold text-ink-950"><FileSpreadsheet className="h-5 w-5 text-brand-600" /> Correspondance des colonnes</h2>
              <label className="flex items-center gap-2 text-sm text-ink-600"><input type="checkbox" checked={hasHeader} onChange={(e) => setHasHeader(e.target.checked)} /> La première ligne contient les titres</label>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {(Object.keys(IMPORT_FIELDS) as ImportField[]).map((f) => (
                <label key={f} className="block">
                  <span className="label">{IMPORT_FIELDS[f]}{(f === "lastName" || f === "fullName") && " *"}</span>
                  <select value={mapping[f] ?? ""} onChange={(e) => setMapping((m) => ({ ...m, [f]: e.target.value === "" ? undefined : Number(e.target.value) }))}
                    className={cn("input", mapping[f] !== undefined && "border-brand-300 bg-brand-50/50")}>
                    <option value="">— ignorer —</option>
                    {headers.map((h, i) => <option key={i} value={i}>{h}</option>)}
                  </select>
                </label>
              ))}
            </div>
          </div>

          <div className="card overflow-hidden">
            <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-4 text-sm">
              <span className="chip bg-brand-50 text-brand-800"><CheckCircle2 className="h-3.5 w-3.5" /> {valid.length} prêtes</span>
              {invalid > 0 && <span className="chip bg-coral-50 text-coral-700"><AlertTriangle className="h-3.5 w-3.5" /> {invalid} sans nom (ignorées)</span>}
              <span className="text-ink-400">Aperçu des 8 premières lignes</span>
            </div>
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead><tr><th>Nom</th><th>Prénom</th><th>Sexe</th><th>Naissance</th><th>Téléphone</th><th>Commune</th><th>Allergies</th></tr></thead>
                <tbody>
                  {mapped.slice(0, 8).map((m, i) => m.row ? (
                    <tr key={i}><td className="font-semibold">{m.row.lastName}</td><td>{m.row.firstName}</td><td>{m.row.sex}</td><td>{m.row.birthDate ?? "—"}</td><td>{m.row.phone ?? "—"}</td><td>{m.row.city ?? "—"}</td><td>{m.row.allergies ?? "—"}</td></tr>
                  ) : <tr key={i} className="bg-coral-50/50 text-coral-700"><td colSpan={7}>Ligne {i + 1} : {m.error}</td></tr>)}
                </tbody>
              </table>
            </div>
          </div>

          <div className="flex justify-end">
            <button disabled={pending || !valid.length || valid.length > MAX_IMPORT_ROWS} className="btn-primary"
              onClick={() => exec(() => importPatients(valid), { onDone: (r) => { if (r.ok && r.data) setResult(r.data); } })}>
              {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} Importer {valid.length} patients
            </button>
          </div>
        </>
      )}
    </div>
  );
}
