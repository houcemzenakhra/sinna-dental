import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { AuthForm } from "@/components/auth-form";
import { readPending2fa } from "@/lib/auth/pending";
import { verifySecondFactor } from "../actions";

export const metadata = { title: "Double authentification" };

export default async function TwoFactorPage() {
  if (!(await readPending2fa())) redirect("/login");
  return (
    <AuthShell>
      <div className="glass-strong p-8">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-brand-500/10 text-brand-700"><ShieldCheck className="h-6 w-6" /></span>
        <h1 className="mt-4 text-2xl font-bold text-ink-950">Code de vérification</h1>
        <p className="mt-1 text-sm text-ink-500">Saisissez le code à 6 chiffres affiché dans votre application d&apos;authentification (Google Authenticator, Microsoft Authenticator…).</p>
        <AuthForm action={verifySecondFactor} submit="Vérifier">
          <input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength={6} required autoFocus
            className="input h-14 text-center font-mono text-2xl tracking-[0.5em]" placeholder="000000" />
        </AuthForm>
        <p className="mt-5 text-center text-sm text-ink-500"><Link href="/login" className="font-semibold text-brand-700 hover:underline">Retour à la connexion</Link></p>
      </div>
    </AuthShell>
  );
}
