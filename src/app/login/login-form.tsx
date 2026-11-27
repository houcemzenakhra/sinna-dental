"use client";

import { useActionState, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Lock, Mail, ArrowRight, Loader2, Stethoscope, Crown, Headset, Calculator } from "lucide-react";
import { login, type LoginState } from "./actions";
import { Logo } from "@/components/logo";

const DEMO = [
  { email: "titulaire@sinna.dz", role: "Titulaire", icon: Crown, tone: "from-coral-400 to-coral-600" },
  { email: "dentiste@sinna.dz", role: "Dentiste", icon: Stethoscope, tone: "from-brand-400 to-brand-700" },
  { email: "assistante@sinna.dz", role: "Assistante", icon: Headset, tone: "from-mint-400 to-brand-500" },
  { email: "comptable@sinna.dz", role: "Comptable", icon: Calculator, tone: "from-amber-400 to-amber-600" },
];

export function LoginForm({ demo, notice }: { demo: boolean; notice?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const email = useRef<HTMLInputElement>(null);
  const pwd = useRef<HTMLInputElement>(null);

  return (
    <motion.div
      initial={{ opacity: 0, y: 24, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: "spring", stiffness: 120, damping: 18 }}
      className="glass-strong w-full max-w-md p-8"
    >
      <div className="mb-8 lg:hidden"><Logo /></div>
      <h2 className="text-2xl font-bold text-ink-950">Bon retour 👋</h2>
      <p className="mt-1 text-sm text-ink-500">Connectez-vous à l&apos;espace de votre cabinet.</p>

      {notice && <p className="mt-5 rounded-xl bg-mint-50 px-3 py-2 text-sm font-medium text-brand-800">{notice}</p>}
      <form action={action} className="mt-7 space-y-4">
        <div>
          <label className="label" htmlFor="email">E-mail</label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input ref={email} id="email" name="email" type="email" autoComplete="username" required className="input pl-9" placeholder="vous@cabinet.dz" />
          </div>
        </div>
        <div>
          <div className="flex items-center justify-between">
            <label className="label" htmlFor="password">Mot de passe</label>
            <a href="/forgot" className="mb-1.5 text-xs font-semibold text-brand-700 hover:underline">Oublié ?</a>
          </div>
          <div className="relative">
            <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input ref={pwd} id="password" name="password" type="password" autoComplete="current-password" required className="input pl-9" placeholder="••••••••" />
          </div>
        </div>
        <AnimatePresence>
          {state.error && (
            <motion.p initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }}
              className="rounded-xl bg-coral-50 px-3 py-2 text-sm font-medium text-coral-700" role="alert">
              {state.error}
            </motion.p>
          )}
        </AnimatePresence>
        <button className="btn-primary group h-11 w-full" disabled={pending}>
          {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <>Se connecter <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" /></>}
        </button>
      </form>

      <p className="mt-6 text-center text-sm text-ink-500">Nouveau cabinet ? <a href="/signup" className="font-semibold text-brand-700 hover:underline">Essai gratuit 30 jours</a></p>

      {demo && (
        <div className="mt-8">
          <div className="mb-3 flex items-center gap-3 text-xs font-semibold uppercase tracking-wider text-ink-400">
            <span className="h-px flex-1 bg-ink-200" /> Comptes de démonstration <span className="h-px flex-1 bg-ink-200" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            {DEMO.map((d, i) => (
              <motion.button
                key={d.email}
                type="button"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.15 + i * 0.06 }}
                whileHover={{ y: -2 }}
                onClick={() => { if (email.current && pwd.current) { email.current.value = d.email; pwd.current.value = "Sinna2026!"; } }}
                className="flex items-center gap-2 rounded-xl border border-ink-100 bg-white/70 p-2.5 text-left text-sm transition hover:border-brand-200 hover:shadow-lift"
              >
                <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-gradient-to-br ${d.tone} text-white`}><d.icon className="h-4 w-4" /></span>
                <span className="font-semibold text-ink-800">{d.role}</span>
              </motion.button>
            ))}
          </div>
          <p className="mt-3 text-center text-xs text-ink-400">Cliquez un rôle pour remplir le formulaire · mot de passe <code className="font-semibold text-ink-600">Sinna2026!</code></p>
        </div>
      )}
    </motion.div>
  );
}
