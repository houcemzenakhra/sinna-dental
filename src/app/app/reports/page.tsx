import { sql } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { monthlyRevenue } from "@/lib/queries";
import { AnimatedNumber, FadeIn, Stagger, StaggerItem } from "@/components/ui";
import { CategoryDonut, ProfitBars } from "@/components/charts";
import { formatDA } from "@/lib/utils";

export const metadata = { title: "Rapports" };

export default async function Reports() {
  const u = await requirePage("reports.read");
  const c = u.clinicId;
  const [months, cats, byDentist, topActs, kpi] = await Promise.all([
    monthlyRevenue(c, 12),
    db.execute<{ name: string; value: number }>(sql`
      SELECT a.category AS name, SUM(t.price)::int AS value FROM treatments t JOIN acts a ON a.id = t.act_id
      WHERE t.clinic_id = ${c} AND t.status = 'done' AND t.done_at > now() - interval '6 months' GROUP BY 1 ORDER BY 2 DESC`),
    db.execute<{ name: string; color: string; value: number; n: number }>(sql`
      SELECT u.name, u.color, SUM(t.price)::int AS value, COUNT(*)::int AS n FROM treatments t JOIN users u ON u.id = t.dentist_id
      WHERE t.clinic_id = ${c} AND t.status = 'done' AND t.done_at > now() - interval '6 months' GROUP BY 1, 2 ORDER BY 3 DESC`),
    db.execute<{ label: string; n: number; value: number }>(sql`
      SELECT label, COUNT(*)::int AS n, SUM(price)::int AS value FROM treatments
      WHERE clinic_id = ${c} AND status = 'done' AND done_at > now() - interval '6 months' GROUP BY 1 ORDER BY 3 DESC LIMIT 8`),
    db.execute<{ noshow: number; total_appts: number; accepted: number; plans: number; patients: number; billed: number }>(sql`
      SELECT
        (SELECT COUNT(*) FROM appointments WHERE clinic_id = ${c} AND status = 'no_show' AND starts_at > now() - interval '90 days')::int AS noshow,
        (SELECT COUNT(*) FROM appointments WHERE clinic_id = ${c} AND status IN ('done','no_show') AND starts_at > now() - interval '90 days')::int AS total_appts,
        (SELECT COUNT(*) FROM plans WHERE clinic_id = ${c} AND status IN ('accepted','completed'))::int AS accepted,
        (SELECT COUNT(*) FROM plans WHERE clinic_id = ${c} AND status <> 'proposed')::int AS plans,
        (SELECT COUNT(DISTINCT patient_id) FROM treatments WHERE clinic_id = ${c} AND status = 'done' AND done_at > now() - interval '6 months')::int AS patients,
        (SELECT COALESCE(SUM(price),0) FROM treatments WHERE clinic_id = ${c} AND status = 'done' AND done_at > now() - interval '6 months')::int AS billed`),
  ]);
  const k = kpi.rows[0];
  const year = months.reduce((a, m) => ({ paid: a.paid + m.paid, exp: a.exp + m.expenses }), { paid: 0, exp: 0 });
  const maxDent = Math.max(1, ...byDentist.rows.map((d) => d.value));

  const cards = [
    { l: "Encaissé sur 12 mois", v: year.paid, f: "da" as const },
    { l: "Résultat sur 12 mois", v: year.paid - year.exp, f: "da" as const },
    { l: "Panier moyen par patient (6 mois)", v: k.patients ? Math.round(k.billed / k.patients) : 0, f: "da" as const },
    { l: "Taux d'absence (90 jours)", v: k.total_appts ? Math.round((k.noshow / k.total_appts) * 100) : 0, f: "pct" as const },
    { l: "Plans de traitement acceptés", v: k.plans ? Math.round((k.accepted / k.plans) * 100) : 0, f: "pct" as const },
  ];

  return (
    <div className="space-y-6">
      <div><h1 className="page-title">Rapports</h1><p className="mt-1 text-sm text-ink-500">Performance du cabinet. Visible uniquement par le titulaire et le comptable.</p></div>
      <Stagger className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        {cards.map((c) => (
          <StaggerItem key={c.l} className="card p-5">
            <p className="text-xs font-medium text-ink-500">{c.l}</p>
            <p className="mt-2 text-xl font-extrabold tracking-tight text-ink-950"><AnimatedNumber value={c.v} format={c.f} /></p>
          </StaggerItem>
        ))}
      </Stagger>
      <FadeIn className="card p-5">
        <h2 className="font-bold text-ink-950">Encaissements et dépenses, 12 derniers mois</h2>
        <ProfitBars data={months} />
      </FadeIn>
      <div className="grid gap-6 xl:grid-cols-2">
        <FadeIn delay={0.05} className="card p-5">
          <h2 className="font-bold text-ink-950">Chiffre d&apos;affaires par spécialité (6 mois)</h2>
          <CategoryDonut data={cats.rows} />
        </FadeIn>
        <FadeIn delay={0.1} className="card p-5">
          <h2 className="mb-4 font-bold text-ink-950">Par praticien (6 mois)</h2>
          <div className="space-y-4">
            {byDentist.rows.map((d) => (
              <div key={d.name}>
                <div className="mb-1.5 flex justify-between text-sm"><span className="font-semibold text-ink-800">{d.name}</span><span className="tabular-nums text-ink-600">{formatDA(d.value)} · {d.n} actes</span></div>
                <div className="h-3 overflow-hidden rounded-full bg-ink-100"><div className="h-full rounded-full transition-all duration-1000" style={{ width: `${(d.value / maxDent) * 100}%`, background: `linear-gradient(90deg, ${d.color}99, ${d.color})` }} /></div>
              </div>
            ))}
          </div>
          <h3 className="mb-2 mt-8 font-bold text-ink-950">Actes les plus rentables</h3>
          <table className="table-base">
            <tbody>
              {topActs.rows.map((a) => (
                <tr key={a.label}><td className="px-0 font-medium">{a.label}</td><td className="text-ink-500">{a.n}×</td><td className="px-0 text-right font-semibold tabular-nums">{formatDA(a.value)}</td></tr>
              ))}
            </tbody>
          </table>
        </FadeIn>
      </div>
    </div>
  );
}
