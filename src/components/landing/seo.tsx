import { PLANS } from "@/lib/billing";

/** Structured data so search engines show Sinna as software with its DA prices. */
export function LandingJsonLd({ lang }: { lang: "fr" | "ar" }) {
  const data = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "Sinna",
    applicationCategory: "MedicalApplication",
    operatingSystem: "Web",
    inLanguage: lang === "ar" ? "ar-DZ" : "fr-DZ",
    description: lang === "ar"
      ? "برنامج تسيير عيادات طب الأسنان في الجزائر: المواعيد، ملف المريض، المدفوعات، تذكيرات واتساب وفضاء المريض."
      : "Logiciel de gestion de cabinet dentaire pour l'Algérie : agenda, dossier patient, paiements, rappels WhatsApp et espace patient.",
    offers: Object.values(PLANS).map((p) => ({ "@type": "Offer", name: p.name, price: p.monthly, priceCurrency: "DZD" })),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}
