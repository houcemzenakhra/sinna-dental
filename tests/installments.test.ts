import { describe, expect, it } from "vitest";
import { addMonths, installmentState, splitInstallments } from "@/lib/installments";

describe("échéancier", () => {
  it("splits into rounded installments that add up exactly", () => {
    const r = splitInstallments({ total: 100_000, count: 3, firstDate: "2026-01-15" });
    expect(r.map((x) => x.amount)).toEqual([33_300, 33_300, 33_400]);
    expect(r.map((x) => x.dueDate)).toEqual(["2026-01-15", "2026-02-15", "2026-03-15"]);
    expect(r.reduce((a, x) => a + x.amount, 0)).toBe(100_000);
  });
  it("puts the deposit first and starts installments a period later", () => {
    const r = splitInstallments({ total: 90_000, count: 2, firstDate: "2026-01-31", deposit: 30_000 });
    expect(r).toEqual([
      { seq: 1, dueDate: "2026-01-31", amount: 30_000 },
      { seq: 2, dueDate: "2026-02-28", amount: 30_000 },
      { seq: 3, dueDate: "2026-03-31", amount: 30_000 },
    ]);
  });
  it("clamps month ends and leap years", () => {
    expect(addMonths("2028-01-31", 1)).toBe("2028-02-29");
    expect(addMonths("2026-11-30", 3)).toBe("2027-02-28");
  });
  it("classifies installments", () => {
    expect(installmentState({ dueDate: "2026-03-01", paidAt: null }, "2026-03-05")).toBe("overdue");
    expect(installmentState({ dueDate: "2026-03-10", paidAt: null }, "2026-03-05")).toBe("due");
    expect(installmentState({ dueDate: "2026-04-10", paidAt: null }, "2026-03-05")).toBe("upcoming");
    expect(installmentState({ dueDate: "2026-03-01", paidAt: new Date() }, "2026-03-05")).toBe("paid");
  });
});
