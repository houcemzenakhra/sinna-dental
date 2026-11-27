"use client";

import { useRef, useState } from "react";
import { Laptop, Smartphone, X, ShieldCheck, ShieldOff } from "lucide-react";
import { useServerAction } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";
import { changePassword, revokeSession, startTotp, confirmTotp, disableTotp } from "./actions";

export function PasswordForm({ demo }: { demo: boolean }) {
  const { exec, pending } = useServerAction();
  const ref = useRef<HTMLFormElement>(null);
  return (
    <form ref={ref} className="space-y-3" action={(fd) => {
      if (fd.get("next") !== fd.get("confirm")) return exec(async () => ({ ok: false, error: "Les deux mots de passe ne correspondent pas." }));
      exec(() => changePassword(String(fd.get("current")), String(fd.get("next"))), { onDone: (r) => r.ok && ref.current?.reset() });
    }}>
      <input name="current" type="password" required autoComplete="current-password" className="input" placeholder="Mot de passe actuel" />
      <input name="next" type="password" required minLength={10} autoComplete="new-password" className="input" placeholder="Nouveau (10 caractères, lettres et chiffres)" />
      <input name="confirm" type="password" required minLength={10} autoComplete="new-password" className="input" placeholder="Confirmer" />
      <button className="btn-primary w-full" disabled={pending || demo}>{demo ? "Désactivé en démo" : "Mettre à jour"}</button>
    </form>
  );
}

export function SessionList({ sessions, current }: { sessions: { id: string; ip: string | null; ua: string | null; createdAt: string; lastSeenAt: string }[]; current: string }) {
  const { exec, pending } = useServerAction();
  return (
    <ul className="space-y-2">
      {sessions.map((x) => {
        const mobile = /mobile|android|iphone/i.test(x.ua ?? "");
        const Icon = mobile ? Smartphone : Laptop;
        const browser = /edg/i.test(x.ua ?? "") ? "Edge" : /chrome/i.test(x.ua ?? "") ? "Chrome" : /firefox/i.test(x.ua ?? "") ? "Firefox" : /safari/i.test(x.ua ?? "") ? "Safari" : "Navigateur";
        return (
          <li key={x.id} className="flex items-center gap-3 rounded-xl bg-ink-50/70 p-3">
            <Icon className="h-5 w-5 text-brand-600" />
            <div className="min-w-0 flex-1 text-sm">
              <p className="font-semibold text-ink-800">{browser} {x.id === current && <span className="chip ml-1 bg-brand-100 text-brand-800">cet appareil</span>}</p>
              <p className="truncate text-xs text-ink-500">{x.ip} · actif {fmtDateTime(x.lastSeenAt)}</p>
            </div>
            {x.id !== current && <button disabled={pending} onClick={() => exec(() => revokeSession(x.id))} className="btn-ghost h-8 w-8 p-0 text-ink-400 hover:text-coral-600" aria-label="Déconnecter"><X className="h-4 w-4" /></button>}
          </li>
        );
      })}
    </ul>
  );
}

export function TwoFactorCard({ enabled, demo }: { enabled: boolean; demo: boolean }) {
  const { exec, pending } = useServerAction();
  const [setup, setSetup] = useState<{ qr: string; secret: string } | null>(null);
  if (enabled) {
    return (
      <div className="space-y-3">
        <p className="flex items-center gap-2 rounded-xl bg-mint-50 px-3 py-2 text-sm font-semibold text-brand-800"><ShieldCheck className="h-4 w-4" /> Active : un code est demandé à chaque connexion.</p>
        <form className="space-y-2" action={(fd) => exec(() => disableTotp(String(fd.get("password")), String(fd.get("code"))))}>
          <input name="password" type="password" required className="input" placeholder="Mot de passe" autoComplete="current-password" />
          <input name="code" inputMode="numeric" pattern="\d{6}" maxLength={6} required className="input font-mono tracking-widest" placeholder="Code à 6 chiffres" />
          <button className="btn-secondary w-full text-coral-700" disabled={pending}><ShieldOff className="h-4 w-4" /> Désactiver</button>
        </form>
      </div>
    );
  }
  if (setup) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-ink-600">1. Scannez ce QR code avec Google Authenticator, Microsoft Authenticator ou Aegis.</p>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={setup.qr} alt="QR code de double authentification" width={180} height={180} className="mx-auto rounded-xl border border-ink-100 bg-white p-2" />
        <p className="break-all text-center font-mono text-[11px] text-ink-400">{setup.secret}</p>
        <p className="text-sm text-ink-600">2. Saisissez le code affiché pour confirmer.</p>
        <form className="flex gap-2" action={(fd) => exec(() => confirmTotp(String(fd.get("code"))), { onDone: (r) => r.ok && setSetup(null) })}>
          <input name="code" inputMode="numeric" pattern="\d{6}" maxLength={6} required autoFocus className="input font-mono tracking-widest" placeholder="000000" />
          <button className="btn-primary" disabled={pending}>Activer</button>
        </form>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-ink-600">Ajoutez un code temporaire de votre téléphone en plus du mot de passe. Recommandé pour le titulaire et le comptable.</p>
      <button className="btn-primary w-full" disabled={pending || demo}
        onClick={() => exec(() => startTotp(), { onDone: (r) => { if (r.ok && r.data) setSetup(r.data); } })}>
        <ShieldCheck className="h-4 w-4" /> {demo ? "Désactivé en démo" : "Activer la double authentification"}
      </button>
    </div>
  );
}
