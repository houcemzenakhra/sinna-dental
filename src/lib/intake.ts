/** Medical-history questionnaire, bilingual. Kept in one place so the public form, the dossier and the merge agree. */
export type Lang = "fr" | "ar";

export const YES_NO: { key: string; short: string; fr: string; ar: string; target: "conditions" | "allergies" | "medications" | "flag" }[] = [
  { key: "diabetes", short: "Diabète", fr: "Diabète", ar: "السكري", target: "conditions" },
  { key: "hypertension", short: "Hypertension", fr: "Hypertension artérielle", ar: "ارتفاع ضغط الدم", target: "conditions" },
  { key: "heart", short: "Cardiopathie", fr: "Maladie cardiaque, valve, pacemaker", ar: "مرض في القلب، صمام، منظم ضربات", target: "conditions" },
  { key: "asthma", short: "Asthme / trouble respiratoire", fr: "Asthme ou problème respiratoire", ar: "الربو أو مشاكل التنفس", target: "conditions" },
  { key: "epilepsy", short: "Épilepsie", fr: "Épilepsie", ar: "الصرع", target: "conditions" },
  { key: "bleeding", short: "Trouble de la coagulation", fr: "Trouble de la coagulation, saignements prolongés", ar: "اضطراب تخثر الدم أو نزيف طويل", target: "conditions" },
  { key: "infectious", short: "Maladie infectieuse (à préciser)", fr: "Maladie infectieuse (hépatite, VIH, tuberculose…)", ar: "مرض معدٍ (التهاب الكبد، فيروس نقص المناعة، السل…)", target: "conditions" },
  { key: "thyroid", short: "Trouble thyroïdien", fr: "Problème de thyroïde", ar: "مشاكل الغدة الدرقية", target: "conditions" },
  { key: "pregnant", short: "Grossesse / allaitement", fr: "Grossesse en cours ou allaitement", ar: "حمل أو رضاعة", target: "conditions" },
  { key: "anticoagulant", short: "Anticoagulant / antiagrégant", fr: "Je prends un anticoagulant (Sintrom, aspirine, Plavix…)", ar: "أتناول مميّع الدم (سينتروم، أسبرين، بلافيكس…)", target: "medications" },
  { key: "bisphosphonate", short: "Bisphosphonates", fr: "Je prends ou ai pris des bisphosphonates (ostéoporose)", ar: "أتناول أو تناولت أدوية هشاشة العظام", target: "medications" },
  { key: "allergyPenicillin", short: "Pénicilline", fr: "Allergie à la pénicilline / amoxicilline", ar: "حساسية من البنسلين / الأموكسيسيلين", target: "allergies" },
  { key: "allergyAnesthesia", short: "Anesthésiques locaux", fr: "Allergie ou malaise lors d'une anesthésie dentaire", ar: "حساسية أو إغماء عند التخدير", target: "allergies" },
  { key: "allergyLatex", short: "Latex", fr: "Allergie au latex", ar: "حساسية من اللاتكس", target: "allergies" },
  { key: "smoker", short: "Fumeur", fr: "Je fume", ar: "أدخن", target: "flag" },
];

export const TEXT_FIELDS: { key: string; fr: string; ar: string; target: "conditions" | "allergies" | "medications" | "notes" }[] = [
  { key: "otherConditions", fr: "Autres maladies ou opérations", ar: "أمراض أو عمليات أخرى", target: "conditions" },
  { key: "otherAllergies", fr: "Autres allergies", ar: "حساسيات أخرى", target: "allergies" },
  { key: "medications", fr: "Médicaments pris actuellement", ar: "الأدوية التي تتناولها حالياً", target: "medications" },
  { key: "concern", fr: "Motif de consultation / ce qui vous gêne", ar: "سبب الزيارة / ما يزعجك", target: "notes" },
];

export const INTAKE_UI = {
  fr: {
    title: "Questionnaire médical", hello: "Bonjour", intro: "Ces informations protègent votre santé pendant les soins. Elles restent confidentielles au cabinet.",
    yes: "Oui", no: "Non", consent: "Je certifie que ces informations sont exactes et j'accepte que le cabinet les conserve dans mon dossier médical (loi 18-07).",
    sign: "Signez avec le doigt", clear: "Effacer", name: "Nom et prénom du signataire", send: "Envoyer au cabinet",
    done: "Merci ! Votre questionnaire a été transmis au cabinet.", expired: "Ce lien a expiré ou a déjà été utilisé. Demandez un nouveau lien au cabinet.",
    needSign: "Merci de signer avant d'envoyer.", needConsent: "Cochez la case de consentement.",
  },
  ar: {
    title: "الاستبيان الطبي", hello: "مرحباً", intro: "هذه المعلومات تحمي صحتك أثناء العلاج، وتبقى سرية داخل العيادة.",
    yes: "نعم", no: "لا", consent: "أشهد أن هذه المعلومات صحيحة وأوافق على حفظها في ملفي الطبي لدى العيادة (القانون 18-07).",
    sign: "وقّع بإصبعك", clear: "مسح", name: "اسم ولقب الموقّع", send: "إرسال إلى العيادة",
    done: "شكراً! تم إرسال الاستبيان إلى العيادة.", expired: "انتهت صلاحية هذا الرابط أو تم استعماله. اطلب رابطاً جديداً من العيادة.",
    needSign: "يرجى التوقيع قبل الإرسال.", needConsent: "يرجى الموافقة على الشروط.",
  },
} as const;

const merge = (current: string | null | undefined, add: string[]) => {
  const existing = (current ?? "").split(/[,;]\s*/).map((x) => x.trim()).filter(Boolean);
  const lower = new Set(existing.map((x) => x.toLowerCase()));
  const out = [...existing];
  for (const a of add) if (a && !lower.has(a.toLowerCase())) { out.push(a); lower.add(a.toLowerCase()); }
  return out.length ? out.join(", ").slice(0, 1000) : null;
};

/**
 * Turns answers into the dossier's allergy / condition / medication fields, always written in French
 * for the dentist, appended to what is already there without duplicating it.
 */
export function mergeAnswers(answers: Record<string, string | boolean>, current: { allergies?: string | null; conditions?: string | null; medications?: string | null; notes?: string | null }) {
  const add = { allergies: [] as string[], conditions: [] as string[], medications: [] as string[], notes: [] as string[] };
  for (const q of YES_NO) {
    if (answers[q.key] !== true) continue;
    add[q.target === "flag" ? "conditions" : q.target].push(q.short);
  }
  for (const f of TEXT_FIELDS) {
    const v = typeof answers[f.key] === "string" ? (answers[f.key] as string).trim().slice(0, 300) : "";
    if (v) add[f.target].push(f.target === "notes" ? `Motif (questionnaire) : ${v}` : v);
  }
  return {
    allergies: merge(current.allergies, add.allergies),
    conditions: merge(current.conditions, add.conditions),
    medications: merge(current.medications, add.medications),
    notes: add.notes.length ? [current.notes, ...add.notes].filter(Boolean).join("\n").slice(0, 2000) : current.notes ?? null,
  };
}

/** Red flags the dentist must see before touching the patient. */
export function alertsFrom(answers: Record<string, string | boolean>) {
  return ["anticoagulant", "bleeding", "heart", "pregnant", "allergyPenicillin", "allergyAnesthesia", "bisphosphonate", "diabetes"]
    .filter((k) => answers[k] === true)
    .map((k) => YES_NO.find((q) => q.key === k)!.short);
}
