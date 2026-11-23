import Link from "next/link";
import { and, desc, eq, gte, sql } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { can } from "@/lib/auth/rbac";
import { db, schema as s } from "@/lib/db";
import { PAY_METHOD_LABEL, algDayStart, cn, formatDA, fmtDate, fmtDateTime } from "@/lib/utils";
import { AnimatedNumber, FadeIn } from "@/components/ui";
import { ExpenseForm, DeleteExpense } from "./expense-form";
import { Printer } from "lucide-react";

export const metadata = { title: "Finances" };

const PERIODS = { today: "Aujourd'hui", week: "7 jours", month: "Ce mois", quarter: "3 mois" } as const;
type Period = keyof typeof PERIODS;

function since(p: Period) {
  const d = algDayStart();
  if (p === "week") return new Date(d.getTime() - 6 * 86400000);
  if (p === "month") { const m = new Date(d.getTime() + 3600_000); m.setUTCDate(1); return new Date(Date.UTC(m.getUTCFullYear(), m.getUTCMonth(), 1) - 3600_000); }
  if (p === "quarter") return new Date(d.getTime() - 90 * 86400000);
  return d;
}

export default async function Finance({ searchParams }: { searchParams: Promise<{ tab?: string; p?: string }> }) {
  const u = await requirePage("finance.read");
  const sp = await searchParams;
  // Expenses include salaries: only the owner and the accountant see them.
  const canSeeExp = can(u.role, "expenses.write") || can(u.role, "reports.read");
  const tabs = canSeeExp ? ["payments", "debts", "expenses"] : ["payments", "debts"];
  const tab = tabs.includes(sp.tab ?? "") ? sp.tab! : "payments";
  const period: Period = (sp.p && sp.p in PERIODS ? sp.p : "month") as Period;
  const from = since(period);
  const canExp = can(u.role, "expenses.write");

  const [pays, byMethod, debts, exps] = await Promise.all([
    tab === "payments"
      ? db.select({ pay: s.payments, first: s.patients.firstName, last: s.patients.lastName, pid: s.patients.id, by: s.users.name })
          .from(s.payments).innerJoin(s.patients, eq(s.patients.id, s.payments.patientId)).leftJoin(s.users, eq(s.users.id, s.payments.receivedBy))
          .where(and(eq(s.payments.clinicId, u.clinicId), gte(s.payments.createdAt, from))).orderBy(desc(s.payments.createdAt)).limit(200)
      : [],
    db.select({ method: s.payments.method, total: sql<number>`SUM(${s.payments.amount})::int`, n: sql<number>`count(*)::int` })
      .from(s.payments).where(and(eq(s.payments.clinicId, u.clinicId), gte(s.payments.createdAt, from))).groupBy(s.payments.method),
    tab === "debts"
      ? db.execute<{ id: string; first_name: string; last_name: string; phone: string | null; due: number; last_visit: string | null }>(sql`
          SELECT * FROM (
            SELECT p.id, p.first_name, p.last_name, p.phone,
              COALESCE((SELECT SUM(price) FROM treatments t WHERE t.patient_id = p.id AND t.status='done'),0)
              - COALESCE((SELECT SUM(amount) FROM payments y WHERE y.patient_id = p.id),0) AS due,
              (SELECT MAX(done_at) FROM treatments t WHERE t.patient_id = p.id) AS last_visit
            FROM patients p WHERE p.clinic_id = ${u.clinicId}) x WHERE due > 0 ORDER BY due DESC LIMIT 200`).then((r) => r.rows)
      : [],
    tab === "expenses"
      ? db.select().from(s.expenses).where(and(eq(s.expenses.clinicId, u.clinicId), gte(s.expenses.spentOn, from.toISOString().slice(0, 10)))).orderBy(desc(s.expenses.spentOn))
      : [],
  ]);
  const total = byMethod.reduce((a, m) => a + m.total, 0);
  const qs = (o: Record<string, string>) => `/app/finance?${new URLSearchParams({ tab, p: period, ...o })}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div><h1 className="page-title">Finances</h1><p className="mt-1 text-sm text-ink-500">Encaissements, impayés et dépenses du cabinet.</p></div>
        <div className="flex gap-1 rounded-xl bg-white/60 p-1">
          {(Object.keys(PERIODS) as Period[]).map((p) => (
            <Link key={p} href={qs({ p })} className={cn("rounded-lg px-3 py-1.5 text-xs font-semibold", p === period ? "bg-white text-ink-900 shadow" : "text-ink-500")}>{PERIODS[p]}</Link>
          ))}
        </div>
      </div>

      <FadeIn className="grid gap-4 md:grid-cols-[1.2fr_2fr]">
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-600 to-brand-900 p-6 text-white shadow-lift">
          <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-mint-400/30 blur-2xl" />
          <p className="relative text-sm text-mint-200">Encaissé · {PERIODS[period]}</p>
          <p className="relative mt-2 text-4xl font-extrabold tracking-tight"><AnimatedNumber value={total} format="da" /></p>
          <p className="relative mt-1 text-sm text-brand-100">{byMethod.reduce((a, m) => a + m.n, 0)} paiements</p>
        </div>
        <div className="card grid grid-cols-2 gap-3 p-5 sm:grid-cols-3">
          {byMethod.sort((a, b) => b.total - a.total).map((m) => (
            <div key={m.method}>
              <p className="text-xs text-ink-500">{PAY_METHOD_LABEL[m.method]}</p>
              <p className="font-bold tabular-nums text-ink-900">{formatDA(m.total)}</p>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-ink-100"><div className="h-full rounded-full bg-gradient-to-r from-mint-400 to-brand-600" style={{ width: `${total ? (m.total / total) * 100 : 0}%` }} /></div>
            </div>
          ))}
          {byMethod.length === 0 && <p className="col-span-3 text-sm text-ink-400">Aucun encaissement sur la période.</p>}
        </div>
      </FadeIn>

      <div className="flex gap-1 rounded-2xl bg-white/60 p-1 backdrop-blur">
        {[["payments", "Encaissements"], ["debts", "Impayés"], ["expenses", "Dépenses"]].filter(([k]) => tabs.includes(k)).map(([k, l]) => (
          <Link key={k} href={`/app/finance?tab=${k}&p=${period}`} className={cn("rounded-xl px-4 py-2.5 text-sm font-semibold transition", tab === k ? "bg-white text-brand-800 shadow-glass" : "text-ink-500 hover:text-ink-800")}>{l}</Link>
        ))}
      </div>

      <FadeIn className="card overflow-hidden">
        {tab === "payments" && (
          <table className="table-base">
            <thead><tr><th>Reçu</th><th>Date</th><th>Patient</th><th>Mode</th><th>Encaissé par</th><th className="text-right">Montant</th><th /></tr></thead>
            <tbody>
              {pays.map((r) => (
                <tr key={r.pay.id}>
                  <td className="tabular-nums text-ink-500">{r.pay.receiptNo}</td>
                  <td>{fmtDateTime(r.pay.createdAt)}</td>
                  <td><Link href={`/app/patients/${r.pid}`} className="font-semibold hover:text-brand-700">{r.last.toUpperCase()} {r.first}</Link></td>
                  <td>{PAY_METHOD_LABEL[r.pay.method]}</td>
                  <td className="text-ink-500">{r.by ?? "—"}</td>
                  <td className="text-right font-semibold tabular-nums text-brand-700">{formatDA(r.pay.amount)}</td>
                  <td className="text-right"><a href={`/print/receipt/${r.pay.id}`} target="_blank" className="btn-ghost h-8 px-2" aria-label="Imprimer le reçu"><Printer className="h-4 w-4" /></a></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {tab === "debts" && (
          <table className="table-base">
            <thead><tr><th>Patient</th><th>Téléphone</th><th>Dernier soin</th><th className="text-right">Reste à payer</th></tr></thead>
            <tbody>
              {debts.map((d) => (
                <tr key={d.id}>
                  <td><Link href={`/app/patients/${d.id}`} className="font-semibold hover:text-brand-700">{d.last_name.toUpperCase()} {d.first_name}</Link></td>
                  <td className="tabular-nums">{d.phone ? <a href={`https://wa.me/213${d.phone.replace(/^0/, "").replace(/\D/g, "")}?text=${encodeURIComponent(`Bonjour ${d.first_name}, nous vous rappelons un solde de ${formatDA(d.due)} au cabinet. Merci.`)}`} target="_blank" rel="noopener noreferrer" className="hover:text-brand-700">{d.phone} ↗</a> : "—"}</td>
                  <td className="text-ink-500">{fmtDate(d.last_visit)}</td>
                  <td className="text-right font-bold tabular-nums text-coral-600">{formatDA(d.due)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        {tab === "expenses" && (
          <>
            {canExp && <div className="border-b border-ink-100 p-4"><ExpenseForm /></div>}
            <table className="table-base">
              <thead><tr><th>Date</th><th>Libellé</th><th>Catégorie</th><th className="text-right">Montant</th>{canExp && <th />}</tr></thead>
              <tbody>
                {exps.map((e) => (
                  <tr key={e.id}>
                    <td>{fmtDate(e.spentOn)}</td><td className="font-medium">{e.label}</td>
                    <td><span className="chip bg-ink-100 text-ink-600">{e.category}</span></td>
                    <td className="text-right font-semibold tabular-nums text-coral-600">{formatDA(e.amount)}</td>
                    {canExp && <td className="text-right"><DeleteExpense id={e.id} /></td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </>
        )}
        {((tab === "payments" && pays.length === 0) || (tab === "debts" && debts.length === 0) || (tab === "expenses" && exps.length === 0)) && (
          <p className="p-10 text-center text-sm text-ink-400">Rien à afficher sur cette période.</p>
        )}
      </FadeIn>
    </div>
  );
}
