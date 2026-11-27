/** Subscription catalogue (prices in DA, VAT included). Edit here to change pricing. */
export const PLANS = {
  solo: { name: "Solo", monthly: 3900, yearly: 39000, seats: "1 praticien + 1 assistante", features: ["Agenda, dossiers, schéma dentaire", "Caisse et reçus", "Rappels WhatsApp"] },
  cabinet: { name: "Cabinet", monthly: 7900, yearly: 79000, seats: "Jusqu'à 3 praticiens", features: ["Tout Solo", "Imagerie et documents", "Rétrocessions et rapports", "Rappels SMS automatiques*"] },
  centre: { name: "Centre", monthly: 14900, yearly: 149000, seats: "Praticiens illimités", features: ["Tout Cabinet", "Accès API (application mobile)", "Accompagnement prioritaire"] },
} as const;
export type PlanKey = keyof typeof PLANS;
export type Period = "monthly" | "yearly";

export const priceOf = (plan: PlanKey, period: Period) => PLANS[plan][period];

/** New paid-until date: paying early adds to the current period instead of losing days. */
export function extendPaidUntil(current: Date | null, period: Period, now = new Date()) {
  const from = current && current > now ? new Date(current) : new Date(now);
  if (period === "yearly") from.setUTCFullYear(from.getUTCFullYear() + 1);
  else from.setUTCMonth(from.getUTCMonth() + 1);
  return from;
}
