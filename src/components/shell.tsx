"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  LayoutDashboard, CalendarDays, Users, Armchair, Wallet, Building2, FlaskConical, Package, BarChart3, Settings,
  LogOut, Search, Menu, X, ShieldCheck, BellRing, CreditCard, HandCoins, Globe, Sunrise, ShieldPlus, MessagesSquare,
} from "lucide-react";
import { Logo } from "./logo";
import { cn, initials } from "@/lib/utils";
import type { Permission } from "@/lib/auth/rbac";

const NAV: { href: string; label: string; icon: typeof Users; perm: Permission }[] = [
  { href: "/app", label: "Tableau de bord", icon: LayoutDashboard, perm: "dashboard.view" },
  { href: "/app/huddle", label: "Briefing du jour", icon: Sunrise, perm: "agenda.read" },
  { href: "/app/agenda", label: "Agenda", icon: CalendarDays, perm: "agenda.read" },
  { href: "/app/booking", label: "RDV en ligne", icon: Globe, perm: "booking.manage" },
  { href: "/app/whatsapp", label: "Assistant WhatsApp", icon: MessagesSquare, perm: "booking.manage" },
  { href: "/app/waiting-room", label: "Salle d'attente", icon: Armchair, perm: "agenda.read" },
  { href: "/app/patients", label: "Patients", icon: Users, perm: "patients.read" },
  { href: "/app/reminders", label: "Rappels & SMS", icon: BellRing, perm: "agenda.write" },
  { href: "/app/finance", label: "Finances", icon: Wallet, perm: "finance.read" },
  { href: "/app/conventions", label: "Conventions", icon: Building2, perm: "finance.read" },
  { href: "/app/lab", label: "Prothèses & labo", icon: FlaskConical, perm: "lab.read" },
  { href: "/app/inventory", label: "Stock", icon: Package, perm: "inventory.read" },
  { href: "/app/sterilization", label: "Stérilisation", icon: ShieldPlus, perm: "steri.manage" },
  { href: "/app/reports", label: "Rapports", icon: BarChart3, perm: "reports.read" },
  { href: "/app/retro", label: "Rétrocessions", icon: HandCoins, perm: "retro.read" },
  { href: "/app/settings", label: "Paramètres", icon: Settings, perm: "settings.manage" },
  { href: "/app/billing", label: "Abonnement", icon: CreditCard, perm: "billing.manage" },
];

export function Shell({ user, perms, roleLabel, logoutAction, children }: {
  user: { name: string; email: string; clinicName: string; color: string; isDemo: boolean };
  perms: Permission[];
  roleLabel: string;
  logoutAction: () => Promise<void>;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState("");
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        document.getElementById("global-search")?.focus();
      }
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);

  const items = NAV.filter((n) => perms.includes(n.perm));
  const active = (href: string) => (href === "/app" ? path === "/app" : path.startsWith(href));

  const nav = (
    <nav className="flex flex-1 flex-col gap-1">
      {items.map((n) => (
        <Link key={n.href} href={n.href}
          className={cn("relative flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition-colors",
            active(n.href) ? "text-brand-800" : "text-ink-500 hover:text-ink-900")}>
          {active(n.href) && (
            <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-xl border border-white/80 bg-white shadow-glass"
              transition={{ type: "spring", stiffness: 380, damping: 32 }} />
          )}
          <n.icon className={cn("relative h-[18px] w-[18px]", active(n.href) && "text-brand-600")} />
          <span className="relative">{n.label}</span>
        </Link>
      ))}
    </nav>
  );

  const userCard = (
    <div className="glass mt-4 p-3">
      <div className="flex items-center gap-3">
        <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-sm font-bold text-white" style={{ background: user.color }}>{initials(user.name)}</span>
        <Link href="/app/account" className="min-w-0 hover:opacity-80">
          <p className="truncate text-sm font-bold text-ink-900">{user.name}</p>
          <p className="truncate text-xs text-ink-500">{roleLabel} · Mon compte</p>
        </Link>
      </div>
      <form action={logoutAction}>
        <button className="btn-ghost mt-2 h-9 w-full justify-start text-ink-500 hover:text-coral-600"><LogOut className="h-4 w-4" /> Déconnexion</button>
      </form>
    </div>
  );

  return (
    <div className="min-h-screen bg-mesh">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-white/60 bg-white/40 p-4 backdrop-blur-xl lg:flex">
        <Link href="/app" className="mb-6 px-2 pt-1"><Logo /></Link>
        <p className="mb-2 truncate px-3 text-[11px] font-bold uppercase tracking-wider text-ink-400">{user.clinicName}</p>
        {nav}
        <div className="flex items-center gap-2 rounded-xl bg-brand-500/10 px-3 py-2 text-xs font-medium text-brand-800">
          <ShieldCheck className="h-4 w-4" /> Session sécurisée
        </div>
        {userCard}
      </aside>

      <AnimatePresence>
        {open && (
          <motion.div className="fixed inset-0 z-40 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <div className="absolute inset-0 bg-ink-950/30 backdrop-blur-sm" onClick={() => setOpen(false)} />
            <motion.aside initial={{ x: -300 }} animate={{ x: 0 }} exit={{ x: -300 }} transition={{ type: "spring", stiffness: 300, damping: 30 }}
              className="relative flex h-full w-72 flex-col bg-enamel/95 p-4 backdrop-blur-xl">
              <div className="mb-6 flex items-center justify-between px-2"><Logo /><button onClick={() => setOpen(false)} className="btn-ghost h-9 w-9 p-0" aria-label="Fermer le menu"><X className="h-5 w-5" /></button></div>
              {nav}
              {userCard}
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-white/60 bg-enamel/60 px-4 backdrop-blur-xl md:px-8">
          <button className="btn-ghost h-10 w-10 p-0 lg:hidden" onClick={() => setOpen(true)} aria-label="Ouvrir le menu"><Menu className="h-5 w-5" /></button>
          {perms.includes("patients.read") && (
            <form className="relative w-full max-w-md" onSubmit={(e) => { e.preventDefault(); router.push(`/app/patients?q=${encodeURIComponent(q)}`); }}>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <input id="global-search" value={q} onChange={(e) => setQ(e.target.value)} className="input h-10 bg-white/70 pl-9 pr-14" placeholder="Rechercher un patient, un téléphone, un n° de dossier…" />
              <kbd className="absolute right-3 top-1/2 hidden -translate-y-1/2 rounded-md border border-ink-200 bg-white px-1.5 text-[10px] font-semibold text-ink-400 sm:block">Ctrl K</kbd>
            </form>
          )}
          <div className="ml-auto flex items-center gap-3">
            {user.isDemo && <span className="chip hidden bg-coral-100 text-coral-700 sm:inline-flex">Démo</span>}
            <span className="hidden text-sm font-semibold text-ink-600 md:block">
              {new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "Africa/Algiers" }).format(new Date())}
            </span>
          </div>
        </header>
        <main className="mx-auto max-w-[1400px] p-4 md:p-8">{children}</main>
      </div>
    </div>
  );
}
