import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: { default: "Sinna — Gestion de cabinet dentaire", template: "%s · Sinna" },
  description: "Le logiciel de gestion de cabinet dentaire pensé pour l'Algérie : agenda, dossier patient, schéma dentaire, plans de traitement, paiements.",
  icons: { icon: "/icon.svg" },
};

export const viewport: Viewport = { themeColor: "#0a8379" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr">
      <body>{children}</body>
    </html>
  );
}
