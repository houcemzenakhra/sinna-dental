/** Sterilisation helpers (pure, unit-tested). */

export const PROGRAMS = ["134 °C · 18 min (prion)", "134 °C · 4 min (standard)", "121 °C · 20 min (textiles, plastiques)"] as const;
export const DEFAULT_SHELF_DAYS = 90;

/** Short, human-readable pouch code: C0042-07 (cycle 42, pouch 7). Fits a 30 mm label. */
export function packCode(cycleNo: number, index: number) {
  return `C${String(cycleNo).padStart(4, "0")}-${String(index).padStart(2, "0")}`;
}

/** Accepts a scanned value: the code itself, or a URL whose last part or ?c= holds it. */
export function parseScan(raw: string) {
  const t = raw.trim().toUpperCase();
  const m = t.match(/C\d{4,6}-\d{2,3}/);
  return m ? m[0] : null;
}

export type PackState = "quarantine" | "ready" | "used" | "expired" | "recalled";

export function packState(p: { cycleStatus: string; expiresOn: string; usedAt: Date | string | null }, today: string): PackState {
  if (p.cycleStatus === "failed") return "recalled";
  if (p.usedAt) return "used";
  if (p.cycleStatus !== "passed") return "quarantine";
  if (p.expiresOn < today) return "expired";
  return "ready";
}

export const PACK_LABEL: Record<PackState, string> = {
  quarantine: "En attente de validation", ready: "Prêt", used: "Utilisé", expired: "Périmé", recalled: "Cycle non conforme",
};

/** Splits the "contents" textarea into pouches: one line per pouch, "3 x Kit examen" makes three. */
export function expandContents(text: string, max = 60): string[] {
  const out: string[] = [];
  for (const line of text.split(/\n+/).map((l) => l.trim()).filter(Boolean)) {
    const m = line.match(/^(\d{1,2})\s*[x×*]\s*(.+)$/i);
    const n = m ? Math.min(Number(m[1]), max) : 1;
    const label = (m ? m[2] : line).slice(0, 80);
    for (let i = 0; i < n && out.length < max; i++) out.push(label);
  }
  return out;
}
