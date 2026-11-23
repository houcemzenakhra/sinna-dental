"use client";

import Link from "next/link";
import { motion, useScroll, useTransform } from "framer-motion";
import {
  CalendarDays, Stethoscope, Wallet, ShieldCheck, FlaskConical, BarChart3, Armchair, FileText, ArrowRight, Check,
  Lock, History, UserCog, Sparkles, MapPin,
} from "lucide-react";
import { Logo, ToothMark } from "@/components/logo";

const FEATURES = [
  { i: CalendarDays, t: "Agenda intelligent", d: "Semaine samedi–jeudi, deux fauteuils, glisser-déposer et détection des conflits." },
  { i: Stethoscope, t: "Schéma dentaire FDI", d: "Odontogramme interactif adulte et enfant, 5 faces par dent, historique complet." },
  { i: Wallet, t: "Soldes patients clairs", d: "Plans de traitement, versements, reçus et liste des impayés avec rappel WhatsApp." },
  { i: Armchair, t: "Salle d'attente en direct", d: "Qui attend, depuis combien de temps, qui est au fauteuil — en un coup d'œil." },
  { i: FlaskConical, t: "Suivi laboratoire", d: "Couronnes, bridges et prothèses : envoyé, reçu, posé, avec les retards signalés." },
  { i: FileText, t: "Ordonnances et devis", d: "Modèles prêts à l'emploi, impression A4 à l'en-tête du cabinet." },
  { i: BarChart3, t: "Rapports", d: "Encaissements, dépenses, actes rentables et performance par praticien." },
  { i: ShieldCheck, t: "Sécurité par rôle", d: "Titulaire, dentiste, assistante, comptable : chacun voit ce qu'il doit voir." },
];

const PLANS = [
  { n: "Solo", p: "2 500", f: ["1 dentiste + 1 assistante", "Agenda, dossiers, schéma dentaire", "Paiements et reçus", "Support WhatsApp"] },
  { n: "Cabinet", p: "4 500", hot: true, f: ["Jusqu'à 3 dentistes", "Laboratoire et stock", "Rapports et rétrocessions", "Journal d'audit"] },
  { n: "Clinique", p: "8 000", f: ["Utilisateurs illimités", "Plusieurs fauteuils et sites", "Support prioritaire", "Import de vos dossiers offert"] },
];

const reveal = { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-60px" }, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } };

export function Landing() {
  const { scrollY } = useScroll();
  const y1 = useTransform(scrollY, [0, 600], [0, -80]);
  const y2 = useTransform(scrollY, [0, 600], [0, -140]);

  return (
    <div className="relative overflow-hidden bg-mesh">
      <div className="pointer-events-none absolute inset-0 grid-fade" />
      <header className="relative z-20 mx-auto flex max-w-7xl items-center justify-between px-6 py-5">
        <Logo />
        <nav className="hidden items-center gap-8 text-sm font-semibold text-ink-600 md:flex">
          <a href="#features" className="hover:text-brand-700">Fonctionnalités</a>
          <a href="#security" className="hover:text-brand-700">Sécurité</a>
          <a href="#pricing" className="hover:text-brand-700">Tarifs</a>
        </nav>
        <Link href="/login" className="btn-primary">Essayer la démo</Link>
      </header>

      <section className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-6 pb-24 pt-10 lg:grid-cols-[1.05fr_1fr] lg:pt-16">
        <div>
          <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="chip mb-6 bg-white/80 py-1.5 text-brand-700 shadow-sm">
            <MapPin className="h-3.5 w-3.5 text-coral-500" /> Conçu pour les cabinets dentaires algériens
          </motion.p>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}
            className="text-5xl font-extrabold leading-[1.02] tracking-tight text-ink-950 md:text-6xl lg:text-7xl">
            Le cabinet qui <span className="relative inline-block"><span className="text-gradient">tourne tout seul</span>
              <svg viewBox="0 0 300 20" preserveAspectRatio="none" className="absolute -bottom-4 left-0 h-4 w-full" aria-hidden>
                <path d="M4 14 C 80 2, 200 2, 296 12" fill="none" stroke="#ff7a6b" strokeWidth="5" strokeLinecap="round" className="draw-line" />
              </svg>
            </span>.
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }} className="mt-7 max-w-xl text-lg text-ink-600">
            Agenda, schéma dentaire, plans de traitement, paiements et laboratoire réunis dans une seule application, en français, avec des prix en dinars.
          </motion.p>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24 }} className="mt-9 flex flex-wrap gap-3">
            <Link href="/login" className="btn-primary group h-12 px-6 text-base">Ouvrir la démo <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" /></Link>
            <a href="#pricing" className="btn-outline h-12 px-6 text-base">Voir les tarifs</a>
          </motion.div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="mt-10 flex flex-wrap gap-6 text-sm text-ink-500">
            {["30 jours d'essai gratuit", "Installation et import offerts", "Support en français"].map((t) => (
              <span key={t} className="flex items-center gap-2"><Check className="h-4 w-4 text-brand-600" />{t}</span>
            ))}
          </motion.div>
        </div>

        <div className="relative h-[520px]">
          <div className="absolute left-10 top-10 h-72 w-72 animate-blob rounded-full bg-mint-300/50 blur-3xl" />
          <div className="absolute bottom-0 right-0 h-72 w-72 animate-blob rounded-full bg-coral-300/40 blur-3xl [animation-delay:-7s]" />
          <motion.div style={{ y: y1 }} initial={{ opacity: 0, scale: 0.9, rotate: -3 }} animate={{ opacity: 1, scale: 1, rotate: -3 }} transition={{ delay: 0.2, type: "spring", stiffness: 80 }}
            className="glass-strong absolute left-0 top-6 w-[340px] p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Aujourd&apos;hui</p>
            {[["09:00", "BENALI Amina", "Détartrage", "#0a8379", "Terminé"], ["09:30", "HADDAD Yacine", "Endodontie", "#e53a22", "Au fauteuil"], ["10:30", "MEZIANE Sarah", "Couronne", "#0a8379", "En attente"]].map(([h, n, t, c, st], i) => (
              <motion.div key={h} initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 + i * 0.12 }} className="mt-3 flex items-center gap-3 rounded-xl bg-white/80 p-2.5">
                <span className="w-10 text-sm font-bold">{h}</span><span className="h-8 w-1 rounded-full" style={{ background: c }} />
                <span className="flex-1"><span className="block text-sm font-semibold">{n}</span><span className="text-xs text-ink-500">{t}</span></span>
                <span className="chip bg-brand-50 text-brand-700">{st}</span>
              </motion.div>
            ))}
          </motion.div>
          <motion.div style={{ y: y2 }} initial={{ opacity: 0, scale: 0.9, rotate: 4 }} animate={{ opacity: 1, scale: 1, rotate: 3 }} transition={{ delay: 0.35, type: "spring", stiffness: 80 }}
            className="glass-strong absolute right-0 top-48 w-[300px] p-5">
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Schéma dentaire</p>
            <div className="mt-3 grid grid-cols-8 gap-1">
              {Array.from({ length: 16 }).map((_, i) => (
                <motion.div key={i} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.7 + i * 0.03, type: "spring" }}
                  className="aspect-square rounded-md border border-ink-200"
                  style={{ background: [2, 6, 11].includes(i) ? "#f8553f" : [4, 13].includes(i) ? "#0a8379" : i === 9 ? "#d97706" : "white" }} />
              ))}
            </div>
            <div className="mt-4 flex justify-between rounded-xl bg-coral-50 px-3 py-2 text-sm"><span className="text-ink-600">Solde dû</span><b className="text-coral-600">12 500 DA</b></div>
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55 }} className="absolute bottom-8 left-12 animate-floaty">
            <div className="glass-strong flex items-center gap-3 px-4 py-3">
              <ToothMark className="h-10 w-10" />
              <div><p className="text-xs text-ink-500">Encaissé ce mois</p><p className="text-lg font-extrabold text-brand-700">684 000 DA</p></div>
            </div>
          </motion.div>
        </div>
      </section>

      <section id="features" className="relative z-10 mx-auto max-w-7xl px-6 py-20">
        <motion.div {...reveal} className="mx-auto max-w-2xl text-center">
          <p className="chip bg-mint-100 text-brand-800"><Sparkles className="h-3.5 w-3.5" /> Tout le cabinet</p>
          <h2 className="mt-4 text-4xl font-extrabold tracking-tight text-ink-950">Du fauteuil à la caisse, sans papier.</h2>
        </motion.div>
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {FEATURES.map((f, i) => (
            <motion.div key={f.t} {...reveal} transition={{ ...reveal.transition, delay: i * 0.05 }} whileHover={{ y: -6 }}
              className="glass group p-6 transition-shadow hover:shadow-lift">
              <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-md transition group-hover:from-coral-400 group-hover:to-coral-600"><f.i className="h-6 w-6" /></span>
              <h3 className="mt-5 font-bold text-ink-950">{f.t}</h3>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">{f.d}</p>
            </motion.div>
          ))}
        </div>
      </section>

      <section id="security" className="relative z-10 mx-auto max-w-7xl px-6 py-20">
        <motion.div {...reveal} className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-800 via-brand-900 to-ink-950 p-10 text-white md:p-14">
          <div className="absolute -right-20 -top-20 h-80 w-80 animate-blob rounded-full bg-mint-400/20 blur-3xl" />
          <div className="relative grid gap-10 lg:grid-cols-2">
            <div>
              <h2 className="text-4xl font-extrabold tracking-tight">Les données de vos patients, protégées.</h2>
              <p className="mt-4 text-brand-100">Chaque rôle a ses droits, vérifiés côté serveur à chaque action. Chaque consultation de dossier est tracée.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {[
                { i: UserCog, t: "4 rôles", d: "Titulaire, dentiste, assistante, comptable" },
                { i: Lock, t: "Sessions sûres", d: "Jetons chiffrés, verrouillage après 5 échecs" },
                { i: History, t: "Journal d'audit", d: "Qui a vu ou modifié quoi, et quand" },
                { i: ShieldCheck, t: "Loi 18-07", d: "Consentement patient et accès limité" },
              ].map((x) => (
                <div key={x.t} className="glass-dark p-5">
                  <x.i className="h-6 w-6 text-mint-300" />
                  <p className="mt-3 font-bold">{x.t}</p>
                  <p className="mt-1 text-sm text-brand-100/80">{x.d}</p>
                </div>
              ))}
            </div>
          </div>
        </motion.div>
      </section>

      <section id="pricing" className="relative z-10 mx-auto max-w-6xl px-6 py-20">
        <motion.h2 {...reveal} className="text-center text-4xl font-extrabold tracking-tight text-ink-950">Des prix simples, en dinars.</motion.h2>
        <motion.p {...reveal} className="mt-3 text-center text-ink-600">Paiement mensuel ou annuel (2 mois offerts) par CIB, Edahabia, virement ou espèces.</motion.p>
        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {PLANS.map((p, i) => (
            <motion.div key={p.n} {...reveal} transition={{ ...reveal.transition, delay: i * 0.08 }} whileHover={{ y: -8 }}
              className={p.hot ? "relative rounded-3xl bg-gradient-to-b from-brand-600 to-brand-800 p-8 text-white shadow-lift" : "glass-strong p-8"}>
              {p.hot && <span className="chip absolute -top-3 left-8 bg-coral-500 text-white shadow">Le plus choisi</span>}
              <p className={p.hot ? "font-semibold text-mint-200" : "font-semibold text-brand-700"}>{p.n}</p>
              <p className="mt-3 text-4xl font-extrabold">{p.p} <span className="text-base font-semibold opacity-70">DA / mois</span></p>
              <ul className="mt-6 space-y-3 text-sm">
                {p.f.map((f) => <li key={f} className="flex gap-2"><Check className={p.hot ? "h-5 w-5 text-mint-300" : "h-5 w-5 text-brand-600"} />{f}</li>)}
              </ul>
              <Link href="/login" className={p.hot ? "btn mt-8 w-full bg-white text-brand-800 hover:bg-mint-50" : "btn-primary mt-8 w-full"}>Commencer l&apos;essai</Link>
            </motion.div>
          ))}
        </div>
      </section>

      <footer className="relative z-10 border-t border-white/60 bg-white/40 backdrop-blur">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-6 py-8 text-sm text-ink-500 md:flex-row">
          <Logo />
          <p>© {new Date().getFullYear()} Sinna · Logiciel de gestion de cabinet dentaire · Alger</p>
        </div>
      </footer>
    </div>
  );
}
