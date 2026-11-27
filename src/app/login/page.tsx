import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/auth/session";
import { Logo } from "@/components/logo";
import { LoginForm } from "./login-form";
import { ShieldCheck, WifiOff, Sparkles } from "lucide-react";

export const metadata = { title: "Connexion" };

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ reset?: string }> }) {
  const sp = await searchParams;
  if (await getSession()) redirect("/app");
  const demo = process.env.DEMO_MODE === "true";
  return (
    <main className="relative grid min-h-screen overflow-hidden bg-mesh lg:grid-cols-[1.1fr_1fr]">
      <div className="pointer-events-none absolute inset-0 grid-fade" />
      <div className="pointer-events-none absolute -left-24 top-1/3 h-96 w-96 animate-blob rounded-full bg-mint-300/40 blur-3xl" />
      <div className="pointer-events-none absolute right-0 top-0 h-80 w-80 animate-blob rounded-full bg-coral-300/30 blur-3xl [animation-delay:-6s]" />

      <section className="relative hidden flex-col justify-between p-12 lg:flex">
        <Link href="/"><Logo /></Link>
        <div className="max-w-lg">
          <p className="chip mb-5 bg-white/70 text-brand-700 shadow-sm"><Sparkles className="h-3.5 w-3.5" /> Conçu pour les cabinets algériens</p>
          <h1 className="text-5xl font-extrabold leading-[1.05] tracking-tight text-ink-950">
            Votre cabinet, <span className="text-gradient">fluide</span> du fauteuil à la caisse.
          </h1>
          <p className="mt-5 text-lg text-ink-600">Agenda, schéma dentaire, plans de traitement et soldes patients réunis dans un seul espace sécurisé.</p>
          <div className="mt-10 grid gap-3">
            {[
              { i: ShieldCheck, t: "Accès par rôle, sessions chiffrées, journal d'audit" },
              { i: WifiOff, t: "Pensé pour les connexions instables" },
            ].map(({ i: I, t }) => (
              <div key={t} className="glass flex items-center gap-3 px-4 py-3 text-sm font-medium text-ink-700">
                <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-500/10 text-brand-700"><I className="h-5 w-5" /></span>{t}
              </div>
            ))}
          </div>
        </div>
        <p className="text-xs text-ink-400">© {new Date().getFullYear()} Sinna · Données de démonstration uniquement</p>
      </section>

      <section className="relative flex items-center justify-center p-6">
        <LoginForm demo={demo} notice={sp.reset ? "Mot de passe modifié. Connectez-vous avec le nouveau." : undefined} />
      </section>
    </main>
  );
}
