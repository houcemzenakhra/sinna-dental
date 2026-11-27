import { LegalPage } from "@/components/legal-page";

export const metadata = { title: "Politique de confidentialité" };

export default function Privacy() {
  return (
    <LegalPage title="Politique de confidentialité" updated="27 novembre 2026">
      <p>Sinna est un logiciel de gestion de cabinet dentaire. Le cabinet qui s&apos;inscrit est <strong>responsable du traitement</strong> des données de ses patients au sens de la loi n° 18-07 du 10 juin 2018 relative à la protection des personnes physiques dans le traitement des données à caractère personnel. L&apos;éditeur de Sinna agit comme <strong>sous-traitant</strong> : il héberge et sécurise les données pour le compte du cabinet et ne les utilise à aucune autre fin.</p>
      <h2>Données traitées</h2>
      <ul>
        <li>Patients : identité, coordonnées, antécédents médicaux, allergies, traitements, schéma dentaire, imagerie, rendez-vous, paiements.</li>
        <li>Équipe du cabinet : nom, e-mail, rôle, journaux de connexion.</li>
      </ul>
      <h2>Finalités</h2>
      <p>Tenue du dossier patient, prise de rendez-vous et rappels, facturation et encaissements, obligations comptables du cabinet. Aucune revente, aucune publicité, aucun profilage.</p>
      <h2>Données de santé</h2>
      <p>Les données de santé sont des données sensibles. Le cabinet recueille le consentement du patient (case prévue dans la fiche patient) et reste soumis au secret médical. L&apos;accès est limité par rôle : le comptable ne voit pas les données cliniques, l&apos;assistante ne voit pas les rapports financiers.</p>
      <h2>Sécurité</h2>
      <ul>
        <li>Connexion chiffrée (HTTPS/HSTS), mots de passe hachés (bcrypt), double authentification disponible.</li>
        <li>Verrouillage après échecs de connexion, sessions révocables, journal d&apos;audit de chaque consultation et modification.</li>
        <li>Sauvegardes quotidiennes chiffrées.</li>
      </ul>
      <h2>Durée de conservation</h2>
      <p>Les dossiers sont conservés tant que le cabinet est client, puis restitués (export) et supprimés dans les 90 jours suivant la résiliation, sauf obligation légale contraire.</p>
      <h2>Droits des patients</h2>
      <p>Accès, rectification, opposition et effacement s&apos;exercent auprès du cabinet. Sinna fournit au cabinet les outils pour y répondre (impression du dossier, modification, archivage).</p>
      <h2>Autorité de contrôle</h2>
      <p>Autorité nationale de protection des données à caractère personnel (ANPDP). Le cabinet effectue la déclaration ou la demande d&apos;autorisation préalable de son traitement auprès de l&apos;ANPDP.</p>
      <h2>Contact</h2>
      <p>contact@sinna.dz</p>
    </LegalPage>
  );
}
