import type { Metadata } from "next";
import { Landing } from "./landing";
import { LandingJsonLd } from "@/components/landing/seo";

export const metadata: Metadata = {
  title: { absolute: "Sinna — Logiciel de gestion de cabinet dentaire en Algérie" },
  description: "Agenda, dossier patient, schéma dentaire, paiements en dinars, rappels et assistant WhatsApp, espace patient, conventions CNAS. 30 jours d'essai gratuit.",
  alternates: { canonical: "/", languages: { fr: "/", ar: "/ar" } },
  openGraph: { title: "Sinna — Le cabinet qui tourne tout seul", description: "Le logiciel de gestion de cabinet dentaire pensé pour l'Algérie.", locale: "fr_DZ", type: "website" },
};

export default function Home() {
  return <><LandingJsonLd lang="fr" /><Landing lang="fr" /></>;
}
