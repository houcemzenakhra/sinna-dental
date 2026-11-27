import { LegalPage } from "@/components/legal-page";

export const metadata = { title: "Conditions d'utilisation" };

export default function Terms() {
  return (
    <LegalPage title="Conditions générales d'utilisation" updated="27 novembre 2026">
      <h2>1. Objet</h2>
      <p>Les présentes conditions encadrent l&apos;utilisation du logiciel en ligne Sinna par les cabinets dentaires (le « Client »).</p>
      <h2>2. Essai et abonnement</h2>
      <p>Chaque cabinet bénéficie d&apos;un essai gratuit de 30 jours sans engagement. Au-delà, l&apos;abonnement est payable mensuellement ou annuellement en dinars, par carte CIB/Edahabia (Chargily Pay) ou par virement. Sans paiement, l&apos;accès passe en lecture seule : les données restent consultables et exportables.</p>
      <h2>3. Données</h2>
      <p>Le Client reste propriétaire de toutes ses données et peut les exporter à tout moment. L&apos;éditeur agit en sous-traitant conformément à la loi 18-07 (voir la politique de confidentialité).</p>
      <h2>4. Obligations du Client</h2>
      <ul>
        <li>Créer un compte nominatif par membre de l&apos;équipe et garder ses identifiants confidentiels.</li>
        <li>Recueillir le consentement des patients et effectuer les formalités auprès de l&apos;ANPDP.</li>
        <li>Vérifier les documents générés (ordonnances, devis) avant de les remettre.</li>
      </ul>
      <h2>5. Disponibilité</h2>
      <p>L&apos;éditeur vise une disponibilité de 99,5 % hors maintenance annoncée et assure des sauvegardes quotidiennes.</p>
      <h2>6. Responsabilité</h2>
      <p>Sinna est un outil de gestion ; les décisions cliniques relèvent du seul praticien.</p>
      <h2>7. Résiliation</h2>
      <p>Le Client peut résilier à tout moment. Ses données lui sont restituées sur demande puis supprimées sous 90 jours.</p>
      <h2>8. Droit applicable</h2>
      <p>Droit algérien. Tribunaux compétents : Alger.</p>
    </LegalPage>
  );
}
