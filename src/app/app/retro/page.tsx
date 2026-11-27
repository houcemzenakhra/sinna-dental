import Link from "next/link";
import { sql } from "drizzle-orm";
import { ChevronLeft, ChevronRight, Printer } from "lucide-react";
import { requirePage } from "@/lib/auth/session";
import { can } from "@/lib/auth/rbac";
import { db } from "@/lib/db";
import { FadeIn, Stagger, StaggerItem, AnimatedNumber } from "@/components/ui";
import { formatDA, initials } from "@/lib/utils";

export const metadata = { title: "Rétrocessions" };

const MONTHS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

/** Associate fee split: share of fees for acts each dentist performed in the month. */
export default async function Retro({ searchParams }: { searchParams: Promise<{ m?: string }> }) {
  const u = await requirePage("retro.read");
  const all = can(u.role, "reports.read");
  const { m } = await searchParams;
  const now = new Date(Date.now() + 3600_000);
  const [y, mo] = /^\d{4}-\d{2}$/.test(m ?? "") ? m!.split("-").map(Number) : [now.getUTCFullYear(), now.getUTCMonth() + 1];
  const start = new Date(Date.UTC(y, mo - 1, 1) - 3600_000);
  const end = new Date(Date.UTC(y, mo, 1) - 3600_000);
  const key = (yy: number, mm: number) => { const d = new Date(Date.UTC(yy, mm - 1, 1)); return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };

  const rows = (await db.execute<{ id: string; name: string; color: string; pct: number; n: number; fees: number; collected: number }>(sql`
    WITH done AS (
      SELECT t.dentist_id, t.patient_id, t.price FROM treatments t
      WHERE t.clinic_id = ${u.clinicId} AND t.status = 'done' AND t.done_at >= ${start} AND t.done_at < ${end}
    ), ratio AS (
      -- Share of each patient's billed total that has actually been paid, capped at 100 %.
      SELECT p.id AS patient_id,
        LEAST(1, COALESCE((SELECT SUM(amount) FROM payments WHERE patient_id = p.id), 0)::numeric
          / NULLIF((SELECT SUM(price) FROM treatments WHERE patient_id = p.id AND status = 'done'), 0)) AS r
      FROM patients p WHERE p.id IN (SELECT patient_id FROM done)
    )
    SELECT u.id, u.name, u.color, u.commission_pct AS pct, COUNT(d.*)::int AS n, COALESCE(SUM(d.price), 0)::int AS fees,
      COALESCE(SUM(d.price * COALESCE(r.r, 0)), 0)::int AS collected
    FROM users u
    LEFT JOIN done d ON d.dentist_id = u.id
    LEFT JOIN ratio r ON r.patient_id = d.patient_id
    WHERE u.clinic_id = ${u.clinicId} AND u.role IN ('owner', 'dentist') AND u.active
      ${all ? sql`` : sql`AND u.id = ${u.id}`}
    GROUP BY u.id ORDER BY fees DESC`)).rows;

  const totalFees = rows.reduce((a, r) => a + r.fees, 0);
  const totalRetro = rows.reduce((a, r) => a + Math.round((r.collected * r.pct) / 100), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="page-title">Rétrocessions</h1>
          <p className="mt-1 max-w-2xl text-sm text-ink-500">Part des honoraires reversée à chaque praticien associé ou collaborateur : pourcentage fixé dans Paramètres › Utilisateurs, appliqué aux actes réalisés dans le mois et effectivement encaissés.</p>
        </div>
        <div className="glass flex items-center gap-1 p-1">
          <Link href={`/app/retro?m=${key(y, mo - 1)}`} className="btn-ghost h-9 w-9 p-0" aria-label="Mois précédent"><ChevronLeft className="h-4 w-4" /></Link>
          <span className="min-w-36 text-center font-semibold capitalize text-ink-800">{MONTHS[mo - 1]} {y}</span>
          <Link href={`/app/retro?m=${key(y, mo + 1)}`} className="btn-ghost h-9 w-9 p-0" aria-label="Mois suivant"><ChevronRight className="h-4 w-4" /></Link>
        </div>
      </div>

      {all && (
        <Stagger className="grid gap-4 sm:grid-cols-3">
          {[["Honoraires réalisés", totalFees], ["Rétrocessions dues", totalRetro], ["Reste au cabinet (sur encaissé)", rows.reduce((a, r) => a + r.collected, 0) - totalRetro]].map(([l, v]) => (
            <StaggerItem key={l as string} className="card p-5">
              <p className="text-xs font-medium text-ink-500">{l}</p>
              <p className="mt-2 text-2xl font-extrabold text-ink-950"><AnimatedNumber value={v as number} format="da" /></p>
            </StaggerItem>
          ))}
        </Stagger>
      )}

      <FadeIn className="card overflow-x-auto">
        <table className="table-base">
          <thead><tr><th>Praticien</th><th className="text-right">Actes</th><th className="text-right">Honoraires réalisés</th><th className="text-right">dont encaissés</th><th className="text-right">Taux</th><th className="text-right">Rétrocession</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id}>
                <td><span className="flex items-center gap-3"><span className="grid h-8 w-8 place-items-center rounded-lg text-xs font-bold text-white" style={{ background: r.color }}>{initials(r.name)}</span><span className="font-semibold">{r.name}</span></span></td>
                <td className="text-right tabular-nums">{r.n}</td>
                <td className="text-right tabular-nums">{formatDA(r.fees)}</td>
                <td className="text-right tabular-nums text-ink-500">{formatDA(r.collected)}</td>
                <td className="text-right tabular-nums">{r.pct} %</td>
                <td className="text-right text-base font-extrabold tabular-nums text-brand-700">{r.pct ? formatDA(Math.round((r.collected * r.pct) / 100)) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </FadeIn>
      <p className="no-print flex items-center gap-2 text-xs text-ink-400"><Printer className="h-3.5 w-3.5" /> Astuce : Ctrl+P imprime ce relevé pour le praticien.</p>
    </div>
  );
}
