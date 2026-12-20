/** Patient-facing document strings in French and Arabic (Algerian usage, Latin digits). */
export type DocLang = "fr" | "ar";

export const DOC_T = {
  fr: {
    receipt: "Reçu de paiement", receivedFrom: "Reçu de", amount: "Montant reçu", method: "Mode", object: "Objet",
    cashier: "Encaissé par", stamp: "Cachet et signature", file: "dossier n°",
    prescription: "Ordonnance", dentist: "Chirurgien-dentiste", years: "ans", during: "pendant", signature: "Signature et cachet", at: "le",
    quote: "Devis", valid: "valable 3 mois", plan: "Plan de traitement", act: "Acte", tooth: "Dent", total: "Total", price: "Montant",
    quoteNote: "Ce devis est établi à titre indicatif ; il peut évoluer selon les constatations cliniques en cours de traitement.",
    agree: "Bon pour accord, le patient :", dateSign: "Date et signature", practitioner: "Le praticien",
    tel: "Tél.", nif: "NIF", generated: "Document généré par Sinna.", print: "Imprimer", n: "N°",
  },
  ar: {
    receipt: "وصل دفع", receivedFrom: "استلمنا من", amount: "المبلغ المستلم", method: "طريقة الدفع", object: "الموضوع",
    cashier: "استلمه", stamp: "الختم والإمضاء", file: "ملف رقم",
    prescription: "وصفة طبية", dentist: "جراح أسنان", years: "سنة", during: "لمدة", signature: "الإمضاء والختم", at: "في",
    quote: "تقدير الأسعار", valid: "صالح لمدة 3 أشهر", plan: "خطة العلاج", act: "العلاج", tooth: "السن", total: "المجموع", price: "المبلغ",
    quoteNote: "هذا التقدير إرشادي وقد يتغير حسب الملاحظات السريرية أثناء العلاج.",
    agree: "موافقة المريض:", dateSign: "التاريخ والإمضاء", practitioner: "الطبيب المعالج",
    tel: "الهاتف", nif: "رقم التعريف الجبائي", generated: "وثيقة صادرة عن برنامج سِنّة.", print: "طباعة", n: "رقم",
  },
} as const;

export const PAY_METHOD_T: Record<DocLang, Record<string, string>> = {
  fr: { cash: "Espèces", card: "Carte CIB/Edahabia", ccp: "Virement CCP", baridimob: "BaridiMob", cheque: "Chèque", transfer: "Virement bancaire", convention: "Prise en charge (convention)" },
  ar: { cash: "نقدا", card: "بطاقة CIB/الذهبية", ccp: "تحويل CCP", baridimob: "بريدي موب", cheque: "صك", transfer: "تحويل بنكي", convention: "تكفل (اتفاقية)" },
};

export const pickLang = (q: string | undefined, preferred: string | null | undefined): DocLang =>
  q === "ar" || q === "fr" ? q : preferred === "ar" ? "ar" : "fr";

export const docDate = (d: Date | string, lang: DocLang) =>
  new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ-u-nu-latn" : "fr-FR", { day: "2-digit", month: "long", year: "numeric", timeZone: "Africa/Algiers" }).format(new Date(d));

export const docDA = (n: number, lang: DocLang) =>
  `${new Intl.NumberFormat("fr-DZ").format(Math.round(n)).replace(/[\u00a0\u202f]/g, " ")} ${lang === "ar" ? "د.ج" : "DA"}`;
