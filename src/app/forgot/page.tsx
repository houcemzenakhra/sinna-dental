import Link from "next/link";
import { KeyRound, MailCheck } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { AuthForm } from "@/components/auth-form";
import { requestPasswordReset } from "../login/actions";

export const metadata = { title: "Mot de passe oublié" };

export default function ForgotPage() {
  return (
    <AuthShell>
      <div className="glass-strong p-8">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-coral-500/10 text-coral-600"><KeyRound className="h-6 w-6" /></span>
        <h1 className="mt-4 text-2xl font-bold text-ink-950">Mot de passe oublié</h1>
        <p className="mt-1 text-sm text-ink-500">Indiquez l&apos;e-mail de votre compte. Si un compte existe, vous recevrez un lien valable 30 minutes.</p>
        <AuthForm action={requestPasswordReset} submit="Envoyer le lien" done={
          <div className="mt-6 rounded-2xl bg-mint-50 p-5 text-sm text-brand-800">
            <MailCheck className="mb-2 h-6 w-6" />
            Si cette adresse correspond à un compte, un e-mail vient d&apos;être envoyé. Pensez à vérifier les indésirables.
          </div>
        }>
          <div>
            <label className="label" htmlFor="email">E-mail</label>
            <input id="email" name="email" type="email" required autoComplete="email" className="input" placeholder="vous@cabinet.dz" />
          </div>
        </AuthForm>
        <p className="mt-5 text-center text-sm text-ink-500"><Link href="/login" className="font-semibold text-brand-700 hover:underline">Retour à la connexion</Link></p>
      </div>
    </AuthShell>
  );
}
