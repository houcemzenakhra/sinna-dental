import Link from "next/link";
import { UserPlus, AlertTriangle, Archive, Search, FileSpreadsheet } from "lucide-react";
import { requirePage } from "@/lib/auth/session";
import { can } from "@/lib/auth/rbac";
import { patientBalances, searchPatients } from "@/lib/queries";
import { age, cn, formatDA, fmtDate, initials } from "@/lib/utils";
import { FadeIn } from "@/components/ui";

export const metadata = { title: "Patients" };

export default async function PatientsPage({ searchParams }: { searchParams: Promise<{ q?: string; archived?: string }> }) {
  const u = await requirePage("patients.read");
  const { q = "", archived } = await searchParams;
  const list = await searchPatients(u.clinicId, q.slice(0, 80), archived === "1");
  const showMoney = can(u.role, "finance.read");
  const showMedical = can(u.role, "medical.read");
  const bal = showMoney && list.length ? await patientBalances(u.clinicId, list.map((p) => p.id)) : new Map();

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="page-title">Patients</h1>
          <p className="mt-1 text-sm text-ink-500">{list.length} dossier{list.length > 1 ? "s" : ""} {q && <>pour « {q} »</>}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <form className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input name="q" defaultValue={q} className="input w-72 pl-9" placeholder="Nom, téléphone, n° dossier" />
            {archived === "1" && <input type="hidden" name="archived" value="1" />}
          </form>
          <Link href={archived === "1" ? "/app/patients" : "/app/patients?archived=1"} className="btn-outline">
            <Archive className="h-4 w-4" /> {archived === "1" ? "Patients actifs" : "Archivés"}
          </Link>
          {can(u.role, "patients.write") && <Link href="/app/patients/import" className="btn-outline"><FileSpreadsheet className="h-4 w-4" /> Importer</Link>}
          {can(u.role, "patients.write") && <Link href="/app/patients/new" className="btn-primary"><UserPlus className="h-4 w-4" /> Nouveau patient</Link>}
        </div>
      </div>

      <FadeIn className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="table-base">
            <thead className="bg-ink-50/60">
              <tr>
                <th>Patient</th><th>N°</th><th>Âge</th><th>Téléphone</th>
                {showMedical && <th>Alertes</th>}
                {showMoney && <th className="text-right">Solde</th>}
                <th>Créé le</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p) => {
                const b = bal.get(p.id);
                const alerts = [p.allergies, p.conditions, p.medications].filter(Boolean) as string[];
                return (
                  <tr key={p.id} className="group">
                    <td>
                      <Link href={`/app/patients/${p.id}`} className="flex items-center gap-3">
                        <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-xl text-xs font-bold text-white transition group-hover:scale-105",
                          p.sex === "F" ? "bg-gradient-to-br from-coral-300 to-coral-500" : "bg-gradient-to-br from-brand-400 to-brand-600")}>
                          {initials(`${p.firstName} ${p.lastName}`)}
                        </span>
                        <span className="font-semibold text-ink-900 group-hover:text-brand-700">{p.lastName.toUpperCase()} {p.firstName}</span>
                      </Link>
                    </td>
                    <td className="tabular-nums text-ink-500">{p.fileNo}</td>
                    <td className="text-ink-600">{age(p.birthDate) ?? "—"}</td>
                    <td className="tabular-nums text-ink-600">{p.phone ?? "—"}</td>
                    {showMedical && (
                      <td>{alerts.length > 0 && <span className="chip bg-coral-50 text-coral-700" title={alerts.join(" · ")}><AlertTriangle className="h-3 w-3" /> {alerts.length}</span>}</td>
                    )}
                    {showMoney && (
                      <td className={cn("text-right font-semibold tabular-nums", (b?.due ?? 0) > 0 ? "text-coral-600" : "text-ink-400")}>
                        {(b?.due ?? 0) > 0 ? formatDA(b!.due) : "—"}
                      </td>
                    )}
                    <td className="text-ink-500">{fmtDate(p.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {list.length === 0 && <p className="p-12 text-center text-sm text-ink-400">Aucun patient trouvé.</p>}
        </div>
      </FadeIn>
    </div>
  );
}
