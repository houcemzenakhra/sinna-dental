/**
 * No-show risk score. Deliberately simple and explainable: additive points from signals a receptionist
 * would recognise, each with a French reason, so the team trusts it and can act on it.
 * Pure: unit-tested. The database side (collecting the signals) lives in noshow-db.ts.
 */

export type RiskInput = {
  startsAt: Date;
  bookedAt: Date;
  status: string;
  pastVisits: number; // attended (done)
  pastNoShows: number;
  pastCancels: number;
  balanceDue: number; // DA
  confirmRequested?: boolean;
};

export type RiskLevel = "low" | "medium" | "high";
export type Risk = { score: number; level: RiskLevel; reasons: string[] };

/** Approximate Ramadan windows (Algeria, first and last fasting day). Extend each year. */
const RAMADAN: [string, string][] = [
  ["2025-03-01", "2025-03-30"],
  ["2026-02-18", "2026-03-19"],
  ["2027-02-08", "2027-03-09"],
  ["2028-01-28", "2028-02-26"],
];

export function inRamadan(d: Date) {
  const s = new Date(d.getTime() + 3600_000).toISOString().slice(0, 10);
  return RAMADAN.some(([a, b]) => s >= a && s <= b);
}

const algHour = (d: Date) => new Date(d.getTime() + 3600_000).getUTCHours();
const algWeekday = (d: Date) => new Date(d.getTime() + 3600_000).getUTCDay();

export function noShowRisk(i: RiskInput): Risk {
  if (["done", "in_chair", "arrived", "cancelled", "no_show"].includes(i.status)) return { score: 0, level: "low", reasons: [] };
  let score = 6;
  const reasons: string[] = [];
  const add = (pts: number, why: string) => { score += pts; if (pts > 0) reasons.push(why); };

  const history = i.pastVisits + i.pastNoShows;
  if (i.pastNoShows > 0) {
    add(Math.min(36, i.pastNoShows * 12), `${i.pastNoShows} absence${i.pastNoShows > 1 ? "s" : ""} non prévenue${i.pastNoShows > 1 ? "s" : ""} par le passé`);
    if (history >= 2) add(Math.round((i.pastNoShows / history) * 25), "taux d'absence élevé");
  } else if (i.pastVisits >= 3) {
    add(-6, "patient régulier");
  }
  if (i.pastCancels >= 2) add(Math.min(12, i.pastCancels * 4), `${i.pastCancels} annulations`);
  if (history === 0) add(8, "nouveau patient");

  const leadDays = (i.startsAt.getTime() - i.bookedAt.getTime()) / 86400_000;
  if (leadDays > 21) add(10, "réservé il y a plus de 3 semaines");
  else if (leadDays > 7) add(5, "réservé il y a plus d'une semaine");
  else if (leadDays < 1) add(-3, "réservé pour le jour même");

  const h = algHour(i.startsAt);
  if (h < 9 || h >= 16) add(4, h < 9 ? "premier créneau du matin" : "fin de journée");
  if (algWeekday(i.startsAt) === 4) add(4, "jeudi, veille de week-end");
  if (inRamadan(i.startsAt)) add(8, "pendant le Ramadan");
  if (i.balanceDue > 0) add(i.balanceDue >= 10000 ? 7 : 4, "solde impayé");
  if (i.status === "confirmed") add(-15, "");
  if (i.confirmRequested && i.status !== "confirmed") add(6, "confirmation demandée sans réponse");

  score = Math.max(2, Math.min(95, Math.round(score)));
  const level: RiskLevel = score >= 45 ? "high" : score >= 25 ? "medium" : "low";
  return { score, level, reasons };
}

export const RISK_LABEL: Record<RiskLevel, string> = { low: "Risque faible", medium: "Risque moyen", high: "Risque élevé" };
export const RISK_STYLE: Record<RiskLevel, string> = {
  low: "bg-brand-50 text-brand-700",
  medium: "bg-amber-100 text-amber-800",
  high: "bg-coral-100 text-coral-700",
};
