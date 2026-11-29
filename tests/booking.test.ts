import { describe, expect, it } from "vitest";
import { algWeekday, freeSlots, normalizeMobile, slugify } from "@/lib/booking";
import { fromAlgLocal } from "@/lib/utils";

// Wednesday 3 Dec 2025, 07:00 in Algiers.
const now = fromAlgLocal("2025-12-03", "07:00");
const base = { now, days: 3, workStart: "08:00", workEnd: "12:00", slotMin: 60, capacity: 1, busy: [], lunch: null };

describe("freeSlots", () => {
  it("skips Friday and keeps the Algerian Saturday–Thursday week", () => {
    const days = freeSlots(base);
    expect(days.map((d) => d.date)).toEqual(["2025-12-03", "2025-12-04", "2025-12-06"]);
    expect(algWeekday(fromAlgLocal("2025-12-05", "10:00"))).toBe(5);
  });
  it("respects the lead time on the current day", () => {
    const [today] = freeSlots(base);
    expect(today.slots).toEqual(["09:00", "10:00", "11:00"]);
  });
  it("removes slots that are full and keeps them when another dentist is free", () => {
    const busy = [{ start: fromAlgLocal("2025-12-04", "10:00"), end: fromAlgLocal("2025-12-04", "10:30") }];
    expect(freeSlots({ ...base, busy })[1].slots).toEqual(["08:00", "09:00", "11:00"]);
    expect(freeSlots({ ...base, busy, capacity: 2 })[1].slots).toEqual(["08:00", "09:00", "10:00", "11:00"]);
  });
  it("skips the lunch break by default", () => {
    const d = freeSlots({ ...base, lunch: undefined, workEnd: "15:00" })[1];
    expect(d.slots).not.toContain("12:00");
    expect(d.slots).toContain("13:00");
  });
});

describe("helpers", () => {
  it("normalises Algerian mobiles", () => {
    expect(normalizeMobile("+213 550 12 34 56")).toBe("0550123456");
    expect(normalizeMobile("0770-12-34-56")).toBe("0770123456");
    expect(normalizeMobile("021 23 45 67")).toBeNull();
  });
  it("builds safe slugs", () => {
    expect(slugify("Dr. Bénali — Alger Centre")).toBe("dr-benali-alger-centre");
  });
});
