import { describe, expect, it } from "vitest";
import { extractJson, redact, ruleBasedSoap } from "@/lib/ai";

describe("ai helpers", () => {
  it("redacts identifiers before anything leaves the server", () => {
    const r = redact("Mme Amina Benali, 0550 12 34 56, née le 12/03/1988, amina@mail.dz, douleur 36", ["Amina", "Benali"]);
    expect(r).toBe("Mme [patient] [patient], [téléphone], née le [date], [email], douleur 36");
  });
  it("extracts JSON from fenced or chatty replies", () => {
    expect(extractJson<{ a: number }>('Voici :\n```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson("pas de json")).toBeNull();
  });
  it("falls back to a keyword SOAP split without inventing content", () => {
    const s = ruleBasedSoap("Douleur à la mastication depuis 3 jours. On note une carie distale sur 36, test au froid positif. Diagnostic : pulpite réversible. Plan : obturation composite prochain rendez-vous.");
    expect(s.subjective).toContain("Douleur");
    expect(s.objective).toContain("carie distale");
    expect(s.assessment).toContain("pulpite");
    expect(s.plan).toContain("obturation");
  });
});
