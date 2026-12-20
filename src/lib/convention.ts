/** Agreements with companies, mutuals and social security: pure pricing and statement maths. */

export const CONV_KINDS = { company: "Entreprise", mutual: "Mutuelle", cnas: "CNAS", casnos: "CASNOS", other: "Autre" } as const;
export type ConvKind = keyof typeof CONV_KINDS;

export type ConvTerms = { discountPct: number; coveragePct: number; annualCeiling: number | null };

const clampPct = (n: number) => Math.min(100, Math.max(0, Math.round(n)));

/** Agreed tariff for an act at the clinic's list price. */
export function conventionPrice(listPrice: number, discountPct: number) {
  return Math.round((listPrice * (100 - clampPct(discountPct))) / 100);
}

/** Splits one act between organism and patient, honouring what is left of the yearly ceiling. */
export function splitShare(price: number, terms: ConvTerms, usedThisYear = 0) {
  let organism = Math.round((price * clampPct(terms.coveragePct)) / 100);
  if (terms.annualCeiling != null) organism = Math.max(0, Math.min(organism, terms.annualCeiling - usedThisYear));
  return { organism, patient: price - organism };
}

export type RawLine = { treatmentId: string; date: string; patientId: string; patient: string; memberNo: string | null; code: string | null; label: string; tooth: number | null; price: number };
export type StatementLine = RawLine & { organism: number; patientShare: number };

/** Builds statement lines in date order; `used` gives each patient's organism share already billed this year. */
export function buildStatement(lines: RawLine[], terms: ConvTerms, used: Record<string, number> = {}) {
  const spent = { ...used };
  const out: StatementLine[] = [...lines].sort((a, b) => a.date.localeCompare(b.date)).map((l) => {
    const { organism, patient } = splitShare(l.price, terms, spent[l.patientId] ?? 0);
    spent[l.patientId] = (spent[l.patientId] ?? 0) + organism;
    return { ...l, organism, patientShare: patient };
  });
  return {
    lines: out,
    total: out.reduce((n, l) => n + l.price, 0),
    organismTotal: out.reduce((n, l) => n + l.organism, 0),
    byPatient: out.reduce<Record<string, number>>((m, l) => { m[l.patientId] = (m[l.patientId] ?? 0) + l.organism; return m; }, {}),
  };
}

/** "2026-11" → [start, end) instants in Algiers time (UTC+1). */
export function periodRange(period: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(period)) throw new Error("bad period");
  const [y, m] = period.split("-").map(Number);
  return { from: new Date(Date.UTC(y, m - 1, 1, -1)), to: new Date(Date.UTC(y, m, 1, -1)) };
}

export function periodLabel(period: string) {
  const [y, m] = period.split("-").map(Number);
  return new Intl.DateTimeFormat("fr-FR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(Date.UTC(y, m - 1, 15)));
}

/** Days an issued statement has been waiting for payment. */
export function ageDays(issuedAt: Date, now = new Date()) {
  return Math.max(0, Math.floor((now.getTime() - issuedAt.getTime()) / 86_400_000));
}
