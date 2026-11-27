import Link from "next/link";
import { LockKeyhole } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { AuthForm } from "@/components/auth-form";
import { resetPassword } from "../login/actions";

export const metadata = { title: "Nouveau mot de passe" };

export default async function ResetPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  return (
    <AuthShell>
      <div className="glass-strong p-8">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-500/10 text-brand-700"><LockKeyhole className="h-6 w-6" /></span>
        <h1 className="mt-4 text-2xl font-bold text-ink-950">Nouveau mot de passe</h1>
        <p className="mt-1 text-sm text-ink-500">Au moins 10 caractères, avec une lettre et un chiffre. Toutes vos sessions ouvertes seront fermées.</p>
        <AuthForm action={resetPassword} submit="Enregistrer">
          <input type="hidden" name="token" value={token} />
          <div>
            <label className="label" htmlFor="password">Nouveau mot de passe</label>
            <input id="password" name="password" type="password" required minLength={10} autoComplete="new-password" className="input" />
          </div>
          <div>
            <label className="label" htmlFor="confirm">Confirmation</label>
            <input id="confirm" name="confirm" type="password" required minLength={10} autoComplete="new-password" className="input" />
          </div>
        </AuthForm>
        <p className="mt-5 text-center text-sm text-ink-500"><Link href="/login" className="font-semibold text-brand-700 hover:underline">Retour à la connexion</Link></p>
      </div>
    </AuthShell>
  );
}
