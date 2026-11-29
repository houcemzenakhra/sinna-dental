import type { PerioSite, PerioTooth } from "./db/schema";

export type { PerioSite, PerioTooth };
export type PerioChart = Record<string, PerioTooth>;
export type Face = "b" | "l";
export type Cursor = { tooth: number; face: Face; site: number };

export const UPPER = [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28];
export const LOWER = [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38];
export const ORDER = [...UPPER, ...LOWER];

const site = (): PerioSite => ({ pd: null, bop: false, rec: null });
export const emptyTooth = (): PerioTooth => ({ b: [site(), site(), site()], l: [site(), site(), site()], mob: 0, missing: false });
export const emptyChart = (): PerioChart => Object.fromEntries(ORDER.map((t) => [String(t), emptyTooth()]));
const clone = (c: PerioChart): PerioChart => JSON.parse(JSON.stringify(c));

/** Next tooth in charting order that is not marked missing (wraps to null at the end). */
export function nextTooth(chart: PerioChart, tooth: number): number | null {
  const i = ORDER.indexOf(tooth);
  for (let j = i + 1; j < ORDER.length; j++) if (!chart[String(ORDER[j])]?.missing) return ORDER[j];
  return null;
}

/** Moves the cursor one site forward: 3 buccal sites, then 3 lingual, then the next tooth. */
export function advance(chart: PerioChart, c: Cursor): Cursor {
  if (c.site < 2) return { ...c, site: c.site + 1 };
  if (c.face === "b") return { ...c, face: "l", site: 0 };
  const n = nextTooth(chart, c.tooth);
  return n ? { tooth: n, face: "b", site: 0 } : { ...c };
}

export function setDepth(chart: PerioChart, c: Cursor, pd: number): PerioChart {
  const out = clone(chart);
  out[String(c.tooth)][c.face][c.site].pd = Math.max(0, Math.min(15, Math.round(pd)));
  return out;
}

const WORDS: Record<string, number> = {
  zero: 0, "zéro": 0, un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, onze: 11, douze: 12,
};
const num = (w: string): number | null => (/^\d{1,2}$/.test(w) ? Number(w) : w in WORDS ? WORDS[w] : null);

/**
 * Applies a French dictation such as "dent 16 3 2 4 saignement palatin 2 2 3 mobilité 1".
 * Bare numbers fill depths from the cursor and move it along; keywords switch tooth or face,
 * flag bleeding on the last triplet, or set recession and mobility. Pure, so it is unit-tested.
 */
export function applyDictation(chart: PerioChart, cursor: Cursor, text: string): { chart: PerioChart; cursor: Cursor; applied: number } {
  let c = clone(chart);
  let cur = { ...cursor };
  let applied = 0;
  let lastTriplet: { tooth: number; face: Face } | null = null;
  // Speech engines often glue digits ("324") or use dashes; split them into single depths.
  const tokens = text.toLowerCase().normalize("NFC").replace(/[,.;:!?\-]/g, " ").split(/\s+/).filter(Boolean)
    .flatMap((t) => (/^\d{3}$/.test(t) ? t.split("") : [t]));

  for (let i = 0; i < tokens.length; i++) {
    const w = tokens[i];
    const n = num(w);
    if ((w === "dent" || w === "dents") && i + 1 < tokens.length) {
      const t = num(tokens[i + 1]) ?? Number(tokens[i + 1]);
      if (ORDER.includes(t)) { cur = { tooth: t, face: "b", site: 0 }; i++; applied++; }
      continue;
    }
    if (n !== null && ORDER.includes(n) && i > 0 && tokens[i - 1] === "dent") continue;
    if (n !== null) {
      if (c[String(cur.tooth)].missing) continue;
      c = setDepth(c, cur, n);
      lastTriplet = { tooth: cur.tooth, face: cur.face };
      cur = advance(c, cur);
      applied++;
      continue;
    }
    if (/^(saign|bop|sang)/.test(w)) {
      const target = lastTriplet ?? { tooth: cur.tooth, face: cur.face };
      const sites: number[] = [];
      while (i + 1 < tokens.length && /^(distal|milieu|central|mésial|mesial)$/.test(tokens[i + 1])) {
        const p = tokens[++i];
        sites.push(p === "distal" ? 0 : p === "milieu" || p === "central" ? 1 : 2);
      }
      for (const s of sites.length ? sites : [0, 1, 2]) c[String(target.tooth)][target.face][s].bop = true;
      applied++;
      continue;
    }
    if (/^(palatin|palatine|lingual|linguale)$/.test(w)) { cur = { ...cur, face: "l", site: 0 }; applied++; continue; }
    if (/^(vestibulaire|vestibulair|buccal|jugal)$/.test(w)) { cur = { ...cur, face: "b", site: 0 }; applied++; continue; }
    if (/^mobilit/.test(w) && i + 1 < tokens.length) {
      const m = num(tokens[i + 1]);
      if (m !== null) { c[String(cur.tooth)].mob = Math.min(3, m); i++; applied++; }
      continue;
    }
    if (/^r[ée]cession/.test(w)) {
      const face = lastTriplet?.face ?? cur.face, tooth = lastTriplet?.tooth ?? cur.tooth;
      for (let s = 0; s < 3 && i + 1 < tokens.length && num(tokens[i + 1]) !== null; s++) c[String(tooth)][face][s].rec = num(tokens[++i]);
      applied++;
      continue;
    }
    if (/^(absente|absent|manquante|manquant|extraite)$/.test(w)) {
      c[String(cur.tooth)].missing = true;
      const nt = nextTooth(c, cur.tooth);
      if (nt) cur = { tooth: nt, face: "b", site: 0 };
      applied++;
      continue;
    }
    if (/^(suivante|suivant)$/.test(w)) {
      const nt = nextTooth(c, cur.tooth);
      if (nt) cur = { tooth: nt, face: "b", site: 0 };
      applied++;
    }
  }
  return { chart: c, cursor: cur, applied };
}

export type PerioStats = { teeth: number; sites: number; meanPd: number; deep4: number; deep6: number; bopPct: number; pct4: number };

export function perioStats(chart: PerioChart): PerioStats {
  let sites = 0, sum = 0, deep4 = 0, deep6 = 0, bop = 0, teeth = 0;
  for (const t of ORDER) {
    const tooth = chart[String(t)];
    if (!tooth || tooth.missing) continue;
    let measured = false;
    for (const s of [...tooth.b, ...tooth.l]) {
      if (s.pd === null) continue;
      measured = true; sites++; sum += s.pd;
      if (s.pd >= 4) deep4++;
      if (s.pd >= 6) deep6++;
      if (s.bop) bop++;
    }
    if (measured) teeth++;
  }
  const r = (x: number) => Math.round(x * 10) / 10;
  return { teeth, sites, meanPd: sites ? r(sum / sites) : 0, deep4, deep6, bopPct: sites ? Math.round((bop / sites) * 100) : 0, pct4: sites ? Math.round((deep4 / sites) * 100) : 0 };
}

/** Per-site change against an earlier chart: negative = pocket reduced. */
export function siteDelta(now: PerioChart, before: PerioChart | null, tooth: number, face: Face, s: number): number | null {
  const a = now[String(tooth)]?.[face][s]?.pd, b = before?.[String(tooth)]?.[face][s]?.pd;
  return a == null || b == null ? null : a - b;
}

export function sanitizeChart(input: unknown): PerioChart {
  const out = emptyChart();
  if (!input || typeof input !== "object") return out;
  for (const t of ORDER) {
    const v = (input as Record<string, any>)[String(t)];
    if (!v) continue;
    const site = (x: any): PerioSite => ({
      pd: Number.isInteger(x?.pd) && x.pd >= 0 && x.pd <= 15 ? x.pd : null,
      bop: x?.bop === true,
      rec: Number.isInteger(x?.rec) && x.rec >= -5 && x.rec <= 15 ? x.rec : null,
    });
    out[String(t)] = {
      b: [0, 1, 2].map((i) => site(v.b?.[i])), l: [0, 1, 2].map((i) => site(v.l?.[i])),
      mob: Number.isInteger(v.mob) ? Math.max(0, Math.min(3, v.mob)) : 0, missing: v.missing === true,
    };
  }
  return out;
}
