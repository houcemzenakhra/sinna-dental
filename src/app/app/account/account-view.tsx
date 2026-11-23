"use client";

import { useRef } from "react";
import { Laptop, Smartphone, X } from "lucide-react";
import { useServerAction } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";
import { changePassword, revokeSession } from "./actions";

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
