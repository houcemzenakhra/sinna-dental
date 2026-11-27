import { describe, expect, it } from "vitest";
import { algDateStr, algDayStart, fromAlgLocal } from "@/lib/utils";
import { isMobile, reminderDate, reminderTime, renderTemplate, toIntl, waLink, DEFAULT_TEMPLATES } from "@/lib/reminder-text";
import { extendPaidUntil, priceOf } from "@/lib/billing";
import { docDA, pickLang } from "@/lib/print-i18n";

describe("Algiers time", () => {
  it("starts the day at 23:00 UTC the evening before", () => {
    expect(algDayStart(new Date("2026-11-27T22:30:00Z")).toISOString()).toBe("2026-11-26T23:00:00.000Z");
    expect(algDayStart(new Date("2026-11-27T23:30:00Z")).toISOString()).toBe("2026-11-27T23:00:00.000Z");
  });
  it("round-trips local dates", () => {
    const d = fromAlgLocal("2026-03-29", "09:30");
    expect(d.toISOString()).toBe("2026-03-29T08:30:00.000Z"); // no DST in Algeria
    expect(algDateStr(d)).toBe("2026-03-29");
  });
});

describe("reminders", () => {
  const at = new Date("2026-11-28T08:30:00Z"); // Saturday 09:30 in Algiers
  it("formats date and time in both languages", () => {
    expect(reminderDate(at, "fr")).toBe("samedi 28/11");
    expect(reminderDate(at, "ar")).toBe("السبت 28/11");
    expect(reminderTime(at)).toBe("09h30");
  });
  it("fills templates and leaves unknown placeholders", () => {
    expect(renderTemplate(DEFAULT_TEMPLATES.fr, { prenom: "Amina", cabinet: "Cabinet X", date: "samedi 28/11", heure: "09h30", tel: "023" }))
      .toBe("Bonjour Amina, rappel de votre rendez-vous chez Cabinet X le samedi 28/11 à 09h30. Pour annuler : 023.");
    expect(renderTemplate("{prenom} {inconnu}", { prenom: "A", cabinet: "" })).toBe("A {inconnu}");
  });
  it("normalises Algerian numbers and only treats 05/06/07 as mobile", () => {
    expect(toIntl("0550 12 34 56")).toBe("213550123456");
    expect(toIntl("+213661987654")).toBe("213661987654");
    expect(isMobile("0550123456")).toBe(true);
    expect(isMobile("023456789")).toBe(false);
    expect(waLink("0770000000", "a b")).toBe("https://wa.me/213770000000?text=a%20b");
  });
});

describe("billing", () => {
  const now = new Date("2026-11-27T10:00:00Z");
  it("extends from today when expired, from the end date when still active", () => {
    expect(extendPaidUntil(null, "monthly", now).toISOString()).toBe("2026-12-27T10:00:00.000Z");
    expect(extendPaidUntil(new Date("2026-01-01T00:00:00Z"), "yearly", now).toISOString()).toBe("2027-11-27T10:00:00.000Z");
    expect(extendPaidUntil(new Date("2027-01-15T00:00:00Z"), "monthly", now).toISOString()).toBe("2027-02-15T00:00:00.000Z");
  });
  it("prices the yearly plan at ten months", () => expect(priceOf("cabinet", "yearly")).toBe(priceOf("cabinet", "monthly") * 10));
});

describe("documents", () => {
  it("follows the patient's language unless the URL asks otherwise", () => {
    expect(pickLang(undefined, "ar")).toBe("ar");
    expect(pickLang("fr", "ar")).toBe("fr");
    expect(pickLang("xx", null)).toBe("fr");
  });
  it("formats amounts with the right currency label", () => {
    expect(docDA(12500, "fr")).toBe("12 500 DA");
    expect(docDA(12500, "ar")).toBe("12 500 د.ج");
  });
});
