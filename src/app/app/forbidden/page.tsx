import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { requireUser } from "@/lib/auth/session";
import { PERMISSIONS, ROLE_LABEL, type Permission } from "@/lib/auth/rbac";

export default async function Forbidden({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  const u = await requireUser();
  const { p } = await searchParams;
  const label = p && p in PERMISSIONS ? PERMISSIONS[p as Permission] : "cette page";
  return (
    <div className="mx-auto mt-16 max-w-md text-center">
      <div className="relative mx-auto mb-6 grid h-20 w-20 place-items-center">
        <span className="absolute inset-0 animate-pulseRing rounded-full bg-coral-300" />
        <span className="relative grid h-20 w-20 place-items-center rounded-full bg-gradient-to-br from-coral-400 to-coral-600 text-white shadow-lift"><ShieldAlert className="h-9 w-9" /></span>
      </div>
      <h1 className="page-title">Accès réservé</h1>
      <p className="mt-3 text-ink-600">Votre rôle <b>{ROLE_LABEL[u.role]}</b> ne permet pas : <b>{label}</b>. Demandez au titulaire du cabinet si vous en avez besoin.</p>
      <Link href="/app" className="btn-primary mt-6">Retour au tableau de bord</Link>
    </div>
  );
}
