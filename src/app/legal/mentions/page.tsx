import { LegalPage } from "@/components/legal-page";

export const metadata = { title: "Mentions légales" };

export default function Mentions() {
  return (
    <LegalPage title="Mentions légales" updated="11 décembre 2026">
      <h2>Éditeur</h2>
      <p>Sinna est édité par [raison sociale], [forme juridique] au capital de [montant] DA, immatriculée au registre du commerce sous le n° [RC], NIF [NIF], dont le siège est situé [adresse], Algérie.</p>
      <p>Directeur de la publication : [nom]. Contact : [adresse e-mail] · [téléphone].</p>
      <h2>Hébergement</h2>
      <p>Application : Vercel Inc., 440 N Barranca Ave #4133, Covina, CA 91723, États-Unis. Base de données : Neon (Databricks, Inc.).</p>
      <h2>Propriété intellectuelle</h2>
      <p>Les textes, interfaces, logos et le code de Sinna sont protégés. Toute reproduction sans autorisation écrite est interdite.</p>
      <h2>Données de démonstration</h2>
      <p>Les patients, rendez-vous et montants visibles dans la démonstration sont fictifs.</p>
    </LegalPage>
  );
}
