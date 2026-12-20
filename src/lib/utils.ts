import clsx, { type ClassValue } from "clsx";

export const cn = (...c: ClassValue[]) => clsx(c);

export const formatDA = (n: number | null | undefined) =>
  `${new Intl.NumberFormat("fr-DZ").format(Math.round(n ?? 0)).replace(/ | /g, " ")} DA`;

export const fmtDate = (d: Date | string | null | undefined) =>
  d ? new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", year: "numeric", timeZone: "Africa/Algiers" }).format(new Date(d)) : "—";

export const fmtTime = (d: Date | string) =>
  new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: "Africa/Algiers" }).format(new Date(d));

export const fmtDateTime = (d: Date | string) => `${fmtDate(d)} · ${fmtTime(d)}`;

export const age = (birth: string | null | undefined) => {
  if (!birth) return null;
  const b = new Date(birth);
  const n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--;
  return a;
};

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join("");

/** Algiers is UTC+1 all year (no DST). */
export const ALG_OFFSET_MIN = 60;

/** Start of day in Algiers, returned as a UTC Date. */
export function algDayStart(d = new Date()) {
  const local = new Date(d.getTime() + ALG_OFFSET_MIN * 60000);
  local.setUTCHours(0, 0, 0, 0);
  return new Date(local.getTime() - ALG_OFFSET_MIN * 60000);
}

/** Parse "YYYY-MM-DD" + "HH:MM" given in Algiers time into a UTC Date. */
export function fromAlgLocal(dateStr: string, time: string) {
  return new Date(`${dateStr}T${time}:00+01:00`);
}

export function algDateStr(d: Date) {
  const local = new Date(d.getTime() + ALG_OFFSET_MIN * 60000);
  return local.toISOString().slice(0, 10);
}

export const STATUS_LABEL: Record<string, string> = {
  booked: "Réservé", confirmed: "Confirmé", arrived: "En salle d'attente", in_chair: "Au fauteuil",
  done: "Terminé", no_show: "Absent", cancelled: "Annulé",
};

export const STATUS_STYLE: Record<string, string> = {
  booked: "bg-ink-100 text-ink-700",
  confirmed: "bg-brand-100 text-brand-800",
  arrived: "bg-amber-100 text-amber-800",
  in_chair: "bg-sky-100 text-sky-800",
  done: "bg-emerald-100 text-emerald-800",
  no_show: "bg-coral-100 text-coral-700",
  cancelled: "bg-ink-100 text-ink-400 line-through",
};

export const PAY_METHOD_LABEL: Record<string, string> = {
  cash: "Espèces", card: "Carte CIB/Edahabia", ccp: "CCP", baridimob: "BaridiMob", cheque: "Chèque", transfer: "Virement", convention: "Prise en charge (convention)",
};
