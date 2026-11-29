import { describe, expect, it } from "vitest";
import { applyDictation, emptyChart, perioStats, sanitizeChart, siteDelta } from "@/lib/perio";

const start = { tooth: 18, face: "b" as const, site: 0 };

describe("perio dictation", () => {
  it("fills buccal then lingual then moves to the next tooth", () => {
    const r = applyDictation(emptyChart(), start, "dent 16 3 2 4 trois deux cinq 2");
    expect(r.chart["16"].b.map((s) => s.pd)).toEqual([3, 2, 4]);
    expect(r.chart["16"].l.map((s) => s.pd)).toEqual([3, 2, 5]);
    expect(r.chart["15"].b[0].pd).toBe(2);
    expect(r.cursor).toEqual({ tooth: 15, face: "b", site: 1 });
  });
  it("splits glued digits and flags bleeding on the last triplet", () => {
    const r = applyDictation(emptyChart(), start, "dent 26 435 saignement palatin 323 saignement mésial");
    expect(r.chart["26"].b.map((s) => [s.pd, s.bop])).toEqual([[4, true], [3, true], [5, true]]);
    expect(r.chart["26"].l.map((s) => s.bop)).toEqual([false, false, true]);
  });
  it("handles mobility, recession and missing teeth", () => {
    const r = applyDictation(emptyChart(), start, "dent 47 absente 3 3 3 récession 1 0 2 mobilité 2");
    expect(r.chart["47"].missing).toBe(true);
    expect(r.chart["46"].b.map((s) => s.rec)).toEqual([1, 0, 2]);
    expect(r.chart["46"].mob).toBe(2);
  });
  it("skips missing teeth when advancing", () => {
    let c = emptyChart(); c["17"].missing = true;
    const r = applyDictation(c, start, "1 1 1 1 1 1 2");
    expect(r.chart["16"].b[0].pd).toBe(2);
  });
});

describe("perio stats", () => {
  it("computes depth and bleeding indicators on measured sites only", () => {
    const r = applyDictation(emptyChart(), start, "dent 11 2 4 6 saignement distal 2 2 3");
    const s = perioStats(r.chart);
    expect(s).toMatchObject({ teeth: 1, sites: 6, deep4: 2, deep6: 1, bopPct: 17, meanPd: 3.2 });
  });
  it("compares with an earlier exam", () => {
    const before = applyDictation(emptyChart(), start, "dent 36 5").chart;
    const after = applyDictation(emptyChart(), start, "dent 36 3").chart;
    expect(siteDelta(after, before, 36, "b", 0)).toBe(-2);
    expect(siteDelta(after, null, 36, "b", 0)).toBeNull();
  });
  it("sanitizes untrusted input", () => {
    const c = sanitizeChart({ "16": { b: [{ pd: 99, bop: "yes" }, { pd: 3, bop: true }], mob: 9 }, hack: 1 });
    expect(c["16"].b[0]).toEqual({ pd: null, bop: false, rec: null });
    expect(c["16"].b[1].pd).toBe(3);
    expect(c["16"].mob).toBe(3);
    expect(c).not.toHaveProperty("hack");
  });
});
