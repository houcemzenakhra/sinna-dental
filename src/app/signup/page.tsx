import Link from "next/link";
import { redirect } from "next/navigation";
import { Check, Sparkles } from "lucide-react";
import { getSession } from "@/lib/auth/session";
import { AuthShell } from "@/components/auth-shell";
import { AuthForm } from "@/components/auth-form";
import { signup } from "./actions";

export const metadata = { title: "Créer mon cabinet" };

const WILAYAS = ["Alger", "Oran", "Constantine", "Annaba", "Blida", "Sétif", "Batna", "Tlemcen", "Béjaïa", "Tizi Ouzou", "Djelfa", "Biskra", "Chlef", "Boumerdès", "Médéa", "Mostaganem", "Ouargla", "Skikda", "Tipaza", "Jijel", "Bordj Bou Arreridj", "Ghardaïa", "Mascara", "Sidi Bel Abbès"];

export default async function SignupPage() {
  if (await getSession()) redirect("/app");
  return (
    <AuthShell wide>
      <div className="glass-strong p-8">
        <p className="chip bg-coral-50 text-coral-700"><Sparkles className="h-3.5 w-3.5" /> 30 jours gratuits · sans carte</p>
        <h1 className="mt-3 text-2xl font-bold text-ink-950">Créer l&apos;espace de votre cabinet</h1>
        <ul className="mt-3 grid gap-1 text-sm text-ink-600 sm:grid-cols-2">
          {["Agenda, dossiers et schéma dentaire", "Caisse, reçus et soldes patients", "Catalogue d'actes en DA déjà rempli", "Vos données restent les vôtres (export)"].map((t) => (
            <li key={t} className="flex items-center gap-2"><Check className="h-4 w-4 text-brand-600" />{t}</li>
          ))}
        </ul>
        <AuthForm action={signup} submit="Créer mon cabinet">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2"><label className="label" htmlFor="clinic">Nom du cabinet</label><input id="clinic" name="clinic" required className="input" placeholder="Cabinet dentaire Dr Benali" /></div>
            <div><label className="label" htmlFor="city">Ville</label>
              <input id="city" name="city" list="wilayas" required className="input" placeholder="Alger" />
              <datalist id="wilayas">{WILAYAS.map((w) => <option key={w} value={w} />)}</datalist>
            </div>
            <div><label className="label" htmlFor="phone">Mobile (facultatif)</label><input id="phone" name="phone" inputMode="tel" className="input" placeholder="0550 12 34 56" /></div>
            <div className="sm:col-span-2"><label className="label" htmlFor="name">Votre nom</label><input id="name" name="name" required className="input" placeholder="Dr Amina Benali" /></div>
            <div><label className="label" htmlFor="email">E-mail</label><input id="email" name="email" type="email" required autoComplete="email" className="input" placeholder="vous@cabinet.dz" /></div>
            <div><label className="label" htmlFor="password">Mot de passe</label><input id="password" name="password" type="password" minLength={10} required autoComplete="new-password" className="input" placeholder="10 caractères minimum" /></div>
          </div>
          <label className="flex items-start gap-2 text-sm text-ink-600">
            <input type="checkbox" name="terms" required className="mt-0.5 h-4 w-4 rounded border-ink-300 text-brand-600" />
            <span>J&apos;accepte les <Link href="/legal/terms" className="font-semibold text-brand-700 hover:underline">conditions</Link> et la <Link href="/legal/privacy" className="font-semibold text-brand-700 hover:underline">politique de confidentialité</Link> (loi 18-07).</span>
          </label>
        </AuthForm>
        <p className="mt-5 text-center text-sm text-ink-500">Déjà inscrit ? <Link href="/login" className="font-semibold text-brand-700 hover:underline">Se connecter</Link></p>
      </div>
    </AuthShell>
  );
}
