import type { Role } from "@/lib/db/schema";

/**
 * Permission matrix. This is the single source of truth: every server action and
 * every protected page calls `requirePermission()` with one of these keys, so the
 * UI hiding a button is only a convenience, never the security boundary.
 */
export const PERMISSIONS = {
  "dashboard.view": "Voir le tableau de bord",
  "patients.read": "Consulter les patients",
  "patients.write": "Créer et modifier les patients",
  "patients.archive": "Archiver un patient",
  "medical.read": "Voir les antécédents médicaux",
  "clinical.read": "Voir le schéma dentaire et les soins",
  "clinical.write": "Saisir le schéma dentaire et les soins",
  "imaging.write": "Ajouter radios, photos et documents",
  "agenda.read": "Voir l'agenda",
  "agenda.write": "Gérer les rendez-vous",
  "prescriptions.write": "Rédiger des ordonnances",
  "finance.read": "Voir les paiements et soldes",
  "finance.write": "Encaisser des paiements",
  "expenses.write": "Saisir des dépenses",
  "lab.read": "Voir les travaux prothétiques",
  "lab.write": "Gérer les commandes laboratoire",
  "inventory.read": "Voir le stock",
  "inventory.write": "Gérer le stock",
  "reports.read": "Voir les rapports et le chiffre d'affaires",
  "retro.read": "Voir les rétrocessions (les siennes, ou toutes avec les rapports)",
  "settings.manage": "Paramètres du cabinet et tarifs",
  "users.manage": "Gérer les utilisateurs et les rôles",
  "audit.read": "Consulter le journal d'audit",
  "billing.manage": "Gérer l'abonnement Sinna",
  "booking.manage": "Traiter les demandes de rendez-vous en ligne et la liste d'attente",
  "ai.use": "Utiliser l'assistant IA (notes cliniques, explications patient)",
  "steri.manage": "Enregistrer les cycles de stérilisation et tracer les sachets",
} as const;

export type Permission = keyof typeof PERMISSIONS;

const ALL = Object.keys(PERMISSIONS) as Permission[];

export const ROLE_PERMISSIONS: Record<Role, readonly Permission[]> = {
  owner: ALL,
  dentist: [
    "dashboard.view", "patients.read", "patients.write", "medical.read", "clinical.read", "clinical.write", "imaging.write",
    "agenda.read", "agenda.write", "prescriptions.write", "finance.read", "finance.write",
    "lab.read", "lab.write", "inventory.read", "retro.read", "booking.manage", "ai.use", "steri.manage",
  ],
  assistant: [
    "dashboard.view", "patients.read", "patients.write", "medical.read", "clinical.read", "imaging.write",
    "agenda.read", "agenda.write", "finance.read", "finance.write", "lab.read", "lab.write",
    "inventory.read", "inventory.write", "booking.manage", "steri.manage",
  ],
  accountant: [
    "dashboard.view", "patients.read", "finance.read", "finance.write", "expenses.write",
    "lab.read", "inventory.read", "reports.read", "retro.read",
  ],
};

export const ROLE_LABEL: Record<Role, string> = {
  owner: "Titulaire",
  dentist: "Chirurgien-dentiste",
  assistant: "Assistante / Secrétaire",
  accountant: "Comptable",
};

export const ROLE_STYLE: Record<Role, string> = {
  owner: "bg-coral-100 text-coral-700",
  dentist: "bg-brand-100 text-brand-800",
  assistant: "bg-mint-100 text-brand-800",
  accountant: "bg-amber-100 text-amber-800",
};

export function can(role: Role | undefined | null, perm: Permission) {
  return !!role && ROLE_PERMISSIONS[role].includes(perm);
}
