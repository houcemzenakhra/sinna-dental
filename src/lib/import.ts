/** Pure helpers for the patient import (shared by the browser preview, the server action and the tests). */

export const IMPORT_FIELDS = {
  lastName: "Nom",
  firstName: "Prénom",
  fullName: "Nom complet",
  sex: "Sexe",
  birthDate: "Date de naissance",
  phone: "Téléphone",
  email: "E-mail",
  address: "Adresse",
  city: "Commune / ville",
  allergies: "Allergies",
  conditions: "Antécédents",
  notes: "Notes",
} as const;
export type ImportField = keyof typeof IMPORT_FIELDS;
export type Mapping = Partial<Record<ImportField, number>>;

export type ImportRow = {
  firstName: string; lastName: string; sex: "F" | "M"; birthDate: string | null; phone: string | null; email: string | null;
  address: string | null; city: string | null; allergies: string | null; conditions: string | null; notes: string | null;
};

export const MAX_IMPORT_ROWS = 2000;

const strip = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const SYNONYMS: [ImportField, RegExp][] = [
  ["fullName", /^(nom (et )?prenom|nom complet|patient|full ?name|name)$/],
  ["lastName", /^(nom|nom de famille|last ?name|surname|family name)$/],
  ["firstName", /^(prenom|first ?name|given name)$/],
  ["sex", /^(sexe|genre|sex|gender)$/],
  ["birthDate", /(naissance|birth|dob|ne le|date nais)/],
  ["phone", /(tel|telephone|mobile|portable|phone|gsm)/],
  ["email", /(mail|courriel)/],
  ["address", /^(adresse|address)$/],
  ["city", /^(ville|commune|wilaya|city)$/],
  ["allergies", /allerg/],
  ["conditions", /(antecedent|maladie|pathologie|condition)/],
  ["notes", /^(notes?|remarques?|observations?|commentaires?)$/],
];

/** Guesses which column holds which field from the header row (French, English and common variants). */
export function guessMapping(headers: string[]): Mapping {
  const m: Mapping = {};
  headers.forEach((h, i) => {
    const k = strip(String(h ?? ""));
    for (const [field, re] of SYNONYMS) {
      if (m[field] === undefined && re.test(k)) { m[field] = i; break; }
    }
  });
  if (m.firstName !== undefined && m.lastName !== undefined) delete m.fullName;
  return m;
}

/** RFC 4180-ish CSV parser: quotes, escaped quotes, CRLF, and ; or , separators (Excel FR exports use ;). */
export function parseCsv(text: string): string[][] {
  const src = text.replace(/^﻿/, "");
  const firstLine = src.split(/\r?\n/, 1)[0] ?? "";
  const sep = (firstLine.match(/;/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? ";" : ",";
  const rows: string[][] = [];
  let row: string[] = [], cell = "", q = false;
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (q) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') q = false;
      else cell += c;
    } else if (c === '"') q = true;
    else if (c === sep) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim() !== ""));
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Accepts JS dates (from Excel), dd/mm/yyyy, dd-mm-yyyy, dd.mm.yy and yyyy-mm-dd. Returns ISO or null. */
export function parseDate(v: unknown): string | null {
  if (v instanceof Date && !isNaN(v.getTime())) return `${v.getUTCFullYear()}-${pad(v.getUTCMonth() + 1)}-${pad(v.getUTCDate())}`;
  const s = String(v ?? "").trim();
  if (!s) return null;
  let y: number, mo: number, d: number;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) { y = +m[1]; mo = +m[2]; d = +m[3]; }
  else if ((m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/))) {
    d = +m[1]; mo = +m[2]; y = +m[3];
    if (y < 100) y += y > (new Date().getFullYear() % 100) ? 1900 : 2000;
  } else return null;
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d || y < 1900 || dt > new Date()) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}

/** Normalises Algerian numbers to the 0XXXXXXXXX form used everywhere else in the app. */
export function normalizePhone(v: unknown): string | null {
  let d = String(v ?? "").replace(/\D/g, "");
  if (!d) return null;
  if (d.startsWith("00213")) d = "0" + d.slice(5);
  else if (d.startsWith("213")) d = "0" + d.slice(3);
  else if (d.length === 9 && /^[567]/.test(d)) d = "0" + d; // mobile typed without its leading 0
  return d.length >= 9 && d.length <= 13 ? d : null;
}

export function parseSex(v: unknown): "F" | "M" {
  const s = strip(String(v ?? ""));
  return /^(m|h|homme|male|masculin|garcon|monsieur|mr)$/.test(s) ? "M" : "F";
}

const titleCase = (s: string) => s.toLowerCase().replace(/(^|[\s'-])\p{L}/gu, (c) => c.toUpperCase());

export function mapRow(cells: unknown[], m: Mapping): { row?: ImportRow; error?: string } {
  const get = (f: ImportField) => (m[f] === undefined ? "" : String(cells[m[f]!] instanceof Date ? "" : cells[m[f]!] ?? "").trim());
  let lastName = get("lastName"), firstName = get("firstName");
  if ((!lastName || !firstName) && get("fullName")) {
    const parts = get("fullName").split(/\s+/);
    lastName = lastName || parts[0] || "";
    firstName = firstName || parts.slice(1).join(" ");
  }
  if (!lastName) return { error: "Nom manquant" };
  if (!firstName) firstName = "—";
  const t = (f: ImportField, max: number) => get(f).slice(0, max) || null;
  const email = get("email").toLowerCase();
  return {
    row: {
      lastName: lastName.toUpperCase().slice(0, 60),
      firstName: titleCase(firstName).slice(0, 60),
      sex: parseSex(get("sex")),
      birthDate: m.birthDate === undefined ? null : parseDate(cells[m.birthDate]),
      phone: m.phone === undefined ? null : normalizePhone(cells[m.phone]),
      email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email.slice(0, 120) : null,
      address: t("address", 200), city: t("city", 80), allergies: t("allergies", 300), conditions: t("conditions", 300), notes: t("notes", 1000),
    },
  };
}

/** Key used to spot a patient already in the clinic (same name and phone, or same name and birth date). */
export function dedupeKey(r: { firstName: string; lastName: string; phone: string | null; birthDate: string | null }) {
  return `${strip(r.lastName)}|${strip(r.firstName)}|${r.phone ?? r.birthDate ?? ""}`;
}

export const TEMPLATE_CSV = "﻿Nom;Prénom;Sexe;Date de naissance;Téléphone;E-mail;Adresse;Commune;Allergies;Antécédents;Notes\r\n"
  + "BENALI;Amina;F;14/03/1988;0550123456;amina@example.dz;12 rue Didouche Mourad;Alger Centre;Pénicilline;;\r\n"
  + "HADJ;Karim;M;02/11/1975;0661987654;;;Bab Ezzouar;;Diabète type 2;Préfère le matin\r\n";
