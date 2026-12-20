import { and, desc, eq } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { can } from "@/lib/auth/rbac";
import { db, schema as s } from "@/lib/db";
import { algDateStr } from "@/lib/utils";
import { conventionPatients, draftStatement } from "./data";
import { ConventionsView } from "./conventions-view";

export const metadata = { title: "Conventions & tiers payant" };

function lastMonth() {
  const [y, m] = algDateStr(new Date()).split("-").map(Number);
  return m === 1 ? `${y - 1}-12` : `${y}-${String(m - 1).padStart(2, "0")}`;
}

export default async function ConventionsPage({ searchParams }: { searchParams: Promise<{ c?: string; m?: string }> }) {
  const u = await requirePage("finance.read");
  const sp = await searchParams;
  const period = /^\d{4}-(0[1-9]|1[0-2])$/.test(sp.m ?? "") ? sp.m! : lastMonth();
  const [convs, statements] = await Promise.all([
    db.select().from(s.conventions).where(eq(s.conventions.clinicId, u.clinicId)).orderBy(desc(s.conventions.active), s.conventions.name),
    db.select().from(s.conventionStatements).where(eq(s.conventionStatements.clinicId, u.clinicId)).orderBy(desc(s.conventionStatements.number)).limit(100),
  ]);
  const counts = await conventionPatients(u.clinicId, convs.map((c) => c.id));
  const selected = convs.find((c) => c.id === sp.c) ?? convs.find((c) => c.active) ?? convs[0];
  const draft = selected ? await draftStatement(u.clinicId, selected.id, period) : null;
  return (
    <ConventionsView
      canWrite={can(u.role, "finance.write")}
      period={period}
      selectedId={selected?.id ?? null}
      conventions={convs.map((c) => ({
        id: c.id, name: c.name, kind: c.kind, contact: c.contact, discountPct: c.discountPct, coveragePct: c.coveragePct, annualCeiling: c.annualCeiling,
        active: c.active, notes: c.notes, patients: counts.get(c.id) ?? 0,
        owed: statements.filter((st) => st.conventionId === c.id && st.status === "issued").reduce((n, st) => n + st.organismTotal, 0),
      }))}
      draft={draft ? { lines: draft.lines, total: draft.total, organismTotal: draft.organismTotal } : null}
      statements={statements.filter((st) => !selected || st.conventionId === selected.id).map((st) => ({
        id: st.id, number: st.number, period: st.period, total: st.total, organismTotal: st.organismTotal, status: st.status, lines: st.lines.length,
        createdAt: st.createdAt.toISOString(), paidAt: st.paidAt?.toISOString() ?? null, paidRef: st.paidRef,
      }))}
      owedAll={statements.filter((st) => st.status === "issued").reduce((n, st) => n + st.organismTotal, 0)}
      lateCount={statements.filter((st) => st.status === "issued" && Date.now() - st.createdAt.getTime() > 60 * 86400_000).length}
    />
  );
}
