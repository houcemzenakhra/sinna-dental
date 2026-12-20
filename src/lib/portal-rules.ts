/** Pure portal helpers (unit-tested). */

/** Accepts the date of birth as 12/03/1988, 12-03-1988 or 1988-03-12; or the file number when no birth date is on file. */
export function checkIdentity(answer: string, p: { birthDate: string | null; fileNo: number }) {
  const a = answer.trim();
  if (p.birthDate) {
    const m = a.match(/^(\d{1,2})[/.\- ](\d{1,2})[/.\- ](\d{4})$/) ?? null;
    const iso = m ? `${m[3]}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}` : /^\d{4}-\d{2}-\d{2}$/.test(a) ? a : null;
    return iso === p.birthDate;
  }
  return a.replace(/\D/g, "") === String(p.fileNo);
}

/** Patients may cancel online until this many hours before the appointment; after that they call. */
export const CANCEL_NOTICE_HOURS = 24;
export const canCancelOnline = (startsAt: Date, now = new Date()) => startsAt.getTime() - now.getTime() >= CANCEL_NOTICE_HOURS * 3600_000;
