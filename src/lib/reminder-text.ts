/** Pure reminder helpers (no DB), shared by the cron job, the reminders page and the tests. */

export const DEFAULT_TEMPLATES = {
  fr: "Bonjour {prenom}, rappel de votre rendez-vous chez {cabinet} le {date} à {heure}. Pour annuler : {tel}.",
  ar: "مرحبا {prenom}، نذكركم بموعدكم في {cabinet} يوم {date} على الساعة {heure}. للإلغاء: {tel}.",
} as const;

export const RECALL_TEMPLATES = {
  fr: "Bonjour {prenom}, votre dernier contrôle dentaire chez {cabinet} date de plus de 6 mois. Appelez le {tel} pour prendre rendez-vous.",
  ar: "مرحبا {prenom}، مر أكثر من 6 أشهر على آخر فحص لأسنانكم في {cabinet}. اتصلوا على {tel} لتحديد موعد.",
} as const;

export type Lang = "fr" | "ar";
export type TemplateVars = { prenom: string; nom?: string; cabinet: string; date?: string; heure?: string; tel?: string };

export function renderTemplate(tpl: string, v: TemplateVars) {
  return tpl.replace(/\{(\w+)\}/g, (m, k: string) => {
    const val = (v as Record<string, string | undefined>)[k];
    return val === undefined ? m : val;
  }).replace(/\s+/g, " ").trim().slice(0, 480);
}

const DAYS = { fr: ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"], ar: ["الأحد", "الإثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"] };

/** "jeudi 28/11" / "الخميس 28/11" in Algiers time. */
export function reminderDate(d: Date, lang: Lang) {
  const local = new Date(d.getTime() + 3600_000);
  const dd = String(local.getUTCDate()).padStart(2, "0"), mm = String(local.getUTCMonth() + 1).padStart(2, "0");
  return `${DAYS[lang][local.getUTCDay()]} ${dd}/${mm}`;
}
export function reminderTime(d: Date) {
  const local = new Date(d.getTime() + 3600_000);
  return `${String(local.getUTCHours()).padStart(2, "0")}h${String(local.getUTCMinutes()).padStart(2, "0")}`;
}

/** 0550123456 → 213550123456 (format expected by wa.me and most SMS gateways). */
export function toIntl(phone: string | null | undefined) {
  const d = String(phone ?? "").replace(/\D/g, "");
  if (d.startsWith("213") && d.length === 12) return d;
  if (d.startsWith("0") && d.length === 10) return "213" + d.slice(1);
  if (d.length === 9) return "213" + d;
  return null;
}

/** Only mobile lines (05, 06, 07) can receive SMS or WhatsApp. */
export const isMobile = (phone: string | null | undefined) => /^2135|^2136|^2137/.test(toIntl(phone) ?? "");

export const waLink = (phone: string, text: string) => `https://wa.me/${toIntl(phone)}?text=${encodeURIComponent(text)}`;

export const CONFIRM_TEMPLATES = {
  fr: "Bonjour {prenom}, merci de confirmer votre rendez-vous chez {cabinet} le {date} à {heure} en répondant OUI. Si vous ne pouvez pas venir, répondez NON pour libérer la place.",
  ar: "مرحبا {prenom}، يرجى تأكيد موعدكم في {cabinet} يوم {date} على الساعة {heure} بالرد بـ نعم. إذا لم تتمكنوا من الحضور، ردوا بـ لا لنمنح المكان لمريض آخر.",
} as const;
