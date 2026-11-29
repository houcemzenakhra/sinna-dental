import { ALG_OFFSET_MIN, algDateStr, fromAlgLocal } from "./utils";

export type Busy = { start: Date; end: Date };
export type DaySlots = { date: string; label: string; slots: string[] };

const toMin = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + (m || 0);
};
const toHHMM = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;

/** Algiers weekday (0 = Sunday … 5 = Friday, 6 = Saturday). */
export function algWeekday(d: Date) {
  return new Date(d.getTime() + ALG_OFFSET_MIN * 60000).getUTCDay();
}

const DAY_FR = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];
const MONTH_FR = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];

/**
 * Free start times for the next `days` working days (Saturday–Thursday, Friday closed).
 * A slot is free when fewer than `capacity` appointments overlap it (capacity = active dentists),
 * so a two-dentist clinic can take two bookings at the same hour. Nothing about who is booked leaks out:
 * the public page only ever sees start times.
 */
export function freeSlots(o: {
  now: Date; days: number; workStart: string; workEnd: string; slotMin: number; capacity: number; busy: Busy[];
  leadMin?: number; lunch?: [string, string] | null;
}): DaySlots[] {
  const slot = Math.min(Math.max(o.slotMin, 10), 120);
  const start = toMin(o.workStart), end = toMin(o.workEnd);
  const lunch = o.lunch === undefined ? (["12:00", "13:00"] as [string, string]) : o.lunch;
  const earliest = o.now.getTime() + (o.leadMin ?? 120) * 60000;
  const out: DaySlots[] = [];
  let cursor = new Date(o.now);
  for (let i = 0; out.length < o.days && i < o.days * 2 + 7; i++) {
    const date = algDateStr(cursor);
    cursor = new Date(cursor.getTime() + 86400_000);
    const probe = fromAlgLocal(date, "12:00");
    const wd = algWeekday(probe);
    if (wd === 5) continue; // Friday
    const slots: string[] = [];
    for (let m = start; m + slot <= end; m += slot) {
      if (lunch && m < toMin(lunch[1]) && m + slot > toMin(lunch[0])) continue;
      const s = fromAlgLocal(date, toHHMM(m)).getTime();
      const e = s + slot * 60000;
      if (s < earliest) continue;
      const overlapping = o.busy.filter((b) => b.start.getTime() < e && b.end.getTime() > s).length;
      if (overlapping < Math.max(1, o.capacity)) slots.push(toHHMM(m));
    }
    const [y, mo, d] = date.split("-").map(Number);
    out.push({ date, label: `${DAY_FR[wd]} ${d} ${MONTH_FR[mo - 1]}`, slots });
    void y;
  }
  return out;
}

/** Strict slug for the public URL: lowercase ascii, digits and dashes. */
export function slugify(s: string) {
  return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
}

/** Normalises an Algerian mobile to 0XXXXXXXXX, or null if it is not one. */
export function normalizeMobile(raw: string) {
  const d = raw.replace(/[\s.\-()]/g, "").replace(/^\+213/, "0").replace(/^00213/, "0");
  return /^0[5-7]\d{8}$/.test(d) ? d : null;
}
