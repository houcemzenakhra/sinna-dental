/** Échéancier maths: pure, so the split and the overdue logic are unit-tested. */

export type Draft = { seq: number; dueDate: string; amount: number };

/** Adds months to YYYY-MM-DD, clamping the day (31 Jan + 1 month = 28/29 Feb). */
export function addMonths(date: string, months: number) {
  const [y, m, d] = date.split("-").map(Number);
  const target = new Date(Date.UTC(y, m - 1 + months, 1));
  const last = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(d, last));
  return target.toISOString().slice(0, 10);
}

/**
 * Splits a total into an optional deposit (due on the first date) plus `count` installments every
 * `everyMonths` months. Installments are rounded down to 100 DA; the remainder goes on the last one,
 * so the schedule always adds up exactly to the total.
 */
export function splitInstallments(o: { total: number; count: number; firstDate: string; everyMonths?: number; deposit?: number }): Draft[] {
  const total = Math.round(o.total), deposit = Math.max(0, Math.min(Math.round(o.deposit ?? 0), total));
  const count = Math.max(1, Math.min(36, Math.floor(o.count)));
  const step = Math.max(1, Math.floor(o.everyMonths ?? 1));
  const rest = total - deposit;
  const out: Draft[] = [];
  if (deposit > 0) out.push({ seq: 1, dueDate: o.firstDate, amount: deposit });
  const each = Math.floor(rest / count / 100) * 100;
  for (let i = 0; i < count; i++) {
    const amount = i === count - 1 ? rest - each * (count - 1) : each;
    out.push({ seq: out.length + 1, dueDate: addMonths(o.firstDate, deposit > 0 ? (i + 1) * step : i * step), amount });
  }
  return out.filter((x) => x.amount > 0);
}

export type InstState = "paid" | "overdue" | "due" | "upcoming";

/** due = within the next 7 days (or today). */
export function installmentState(i: { dueDate: string; paidAt: Date | string | null }, today: string): InstState {
  if (i.paidAt) return "paid";
  if (i.dueDate < today) return "overdue";
  return i.dueDate <= addDays(today, 7) ? "due" : "upcoming";
}

export function addDays(date: string, days: number) {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
