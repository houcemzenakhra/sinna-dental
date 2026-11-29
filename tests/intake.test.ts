import { describe, expect, it } from "vitest";
import { alertsFrom, mergeAnswers } from "@/lib/intake";

describe("intake merge", () => {
  it("appends answers to the dossier without duplicates", () => {
    const r = mergeAnswers(
      { diabetes: true, allergyPenicillin: true, anticoagulant: true, smoker: true, medications: "Metformine 850", otherAllergies: "pénicilline", concern: "douleur 36" },
      { allergies: "Pénicilline", conditions: null, medications: "", notes: "Patient anxieux" },
    );
    expect(r.allergies).toBe("Pénicilline");
    expect(r.conditions).toBe("Diabète, Fumeur");
    expect(r.medications).toBe("Anticoagulant / antiagrégant, Metformine 850");
    expect(r.notes).toBe("Patient anxieux\nMotif (questionnaire) : douleur 36");
  });
  it("leaves fields untouched when nothing is ticked", () => {
    expect(mergeAnswers({}, { allergies: "Latex" })).toEqual({ allergies: "Latex", conditions: null, medications: null, notes: null });
  });
  it("raises the clinical red flags", () => {
    expect(alertsFrom({ anticoagulant: true, pregnant: true, asthma: true })).toEqual(["Anticoagulant / antiagrégant", "Grossesse / allaitement"]);
  });
});
