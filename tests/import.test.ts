import { describe, expect, it } from "vitest";
import { dedupeKey, guessMapping, mapRow, normalizePhone, parseCsv, parseDate, parseSex, TEMPLATE_CSV } from "@/lib/import";

describe("CSV parsing", () => {
  it("detects ; separators, quotes and CRLF", () => {
    expect(parseCsv('Nom;Prénom\r\n"BEN; ALI";"Amina ""Mina"""\r\n')).toEqual([["Nom", "Prénom"], ["BEN; ALI", 'Amina "Mina"']]);
  });
  it("handles , separators, a BOM and blank lines", () => {
    expect(parseCsv("﻿a,b\n\n1,2\n")).toEqual([["a", "b"], ["1", "2"]]);
  });
  it("parses the downloadable template", () => expect(parseCsv(TEMPLATE_CSV)).toHaveLength(3));
});

describe("column guessing", () => {
  it("maps French and English headers", () => {
    expect(guessMapping(["N°", "Nom", "Prénom", "Date de naissance", "Tél. mobile", "Ville", "Allergies"]))
      .toEqual({ lastName: 1, firstName: 2, birthDate: 3, phone: 4, city: 5, allergies: 6 });
    expect(guessMapping(["Full name", "Phone", "Gender"])).toEqual({ fullName: 0, phone: 1, sex: 2 });
  });
});

describe("value normalisation", () => {
  it.each([["14/03/1988", "1988-03-14"], ["1975-11-02", "1975-11-02"], ["2.1.05", "2005-01-02"], ["31/02/2000", null], ["01/01/2999", null], ["", null]])("date %s", (i, o) => expect(parseDate(i)).toBe(o));
  it("reads Excel dates", () => expect(parseDate(new Date(Date.UTC(1990, 4, 6)))).toBe("1990-05-06"));
  it.each([["+213 550 12 34 56", "0550123456"], ["00213661987654", "0661987654"], ["550123456", "0550123456"], ["023 45 67 89", "023456789"], ["12", null]])("phone %s", (i, o) => expect(normalizePhone(i)).toBe(o));
  it("defaults sex to F unless clearly male", () => {
    expect(parseSex("Homme")).toBe("M"); expect(parseSex("M")).toBe("M"); expect(parseSex("F")).toBe("F"); expect(parseSex("")).toBe("F");
  });
});

describe("row mapping", () => {
  it("splits a full name (NOM Prénom) and title-cases", () => {
    const { row } = mapRow(["benali amina-sara", "0550123456"], { fullName: 0, phone: 1 });
    expect(row).toMatchObject({ lastName: "BENALI", firstName: "Amina-Sara", phone: "0550123456" });
  });
  it("rejects rows without a name", () => expect(mapRow(["", "0550"], { lastName: 0, phone: 1 }).error).toBeTruthy());
  it("drops invalid e-mails", () => expect(mapRow(["X", "not-an-email"], { lastName: 0, email: 1 }).row?.email).toBeNull());
  it("builds the same dedupe key regardless of accents and case", () => {
    expect(dedupeKey({ lastName: "BENALI", firstName: "Hélène", phone: "0550", birthDate: null }))
      .toBe(dedupeKey({ lastName: "benali", firstName: "helene", phone: "0550", birthDate: "1990-01-01" }));
  });
});
