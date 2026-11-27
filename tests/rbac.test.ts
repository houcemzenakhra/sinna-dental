import { describe, expect, it } from "vitest";
import { PERMISSIONS, ROLE_PERMISSIONS, can, type Permission } from "@/lib/auth/rbac";

describe("role permissions", () => {
  it("gives the owner every permission", () => {
    for (const p of Object.keys(PERMISSIONS) as Permission[]) expect(can("owner", p)).toBe(true);
  });
  it("keeps clinical data away from the accountant", () => {
    for (const p of ["clinical.read", "medical.read", "clinical.write", "agenda.read", "imaging.write"] as Permission[]) expect(can("accountant", p)).toBe(false);
    expect(can("accountant", "reports.read")).toBe(true);
  });
  it("keeps finance reports and settings away from dentists and assistants", () => {
    for (const r of ["dentist", "assistant"] as const) {
      expect(can(r, "reports.read")).toBe(false);
      expect(can(r, "settings.manage")).toBe(false);
      expect(can(r, "users.manage")).toBe(false);
      expect(can(r, "billing.manage")).toBe(false);
    }
  });
  it("lets dentists see their own rétrocession but not assistants", () => {
    expect(can("dentist", "retro.read")).toBe(true);
    expect(can("assistant", "retro.read")).toBe(false);
  });
  it("lets assistants upload images but not write clinical notes", () => {
    expect(can("assistant", "imaging.write")).toBe(true);
    expect(can("assistant", "clinical.write")).toBe(false);
  });
  it("only lists known permissions", () => {
    for (const list of Object.values(ROLE_PERMISSIONS)) for (const p of list) expect(PERMISSIONS).toHaveProperty(p);
  });
});
