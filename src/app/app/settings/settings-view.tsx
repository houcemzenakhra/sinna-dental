"use client";

import { useState } from "react";
import { motion } from "framer-motion";
import { UserPlus, KeyRound, LogOut, Power, Lock, Plus, Pencil, EyeOff, Eye } from "lucide-react";
import { Modal, useServerAction } from "@/components/ui";
import { ROLE_LABEL, ROLE_STYLE } from "@/lib/auth/rbac";
import { cn, formatDA, fmtDateTime, initials } from "@/lib/utils";
import type { schema } from "@/lib/db/schema-types";
import { createUser, forceLogout, resetUserPassword, resetUserTotp, setUserCommission, saveAct, setUserActive, setUserRole, toggleAct, updateClinic } from "./actions";
import { setAiEnabled } from "../patients/notes-actions";
import { savePaymentSettings } from "../patients/portal-actions";

type Role = keyof typeof ROLE_LABEL;

export function ClinicForm({ clinic }: { clinic: { name: string; address: string | null; city: string | null; phone: string | null; email: string | null; nif: string | null; workStart: string; workEnd: string } }) {
  const { exec, pending } = useServerAction();
  const f = (fd: FormData, k: string) => String(fd.get(k) ?? "");
  return (
    <form className="grid gap-4 sm:grid-cols-2" action={(fd) => exec(() => updateClinic({
      name: f(fd, "name"), address: f(fd, "address"), city: f(fd, "city"), phone: f(fd, "phone"), email: f(fd, "email"), nif: f(fd, "nif"),
      workStart: f(fd, "workStart"), workEnd: f(fd, "workEnd"),
    }))}>
      <div className="sm:col-span-2"><label className="label">Nom du cabinet</label><input name="name" defaultValue={clinic.name} required className="input" /></div>
      <div><label className="label">Adresse</label><input name="address" defaultValue={clinic.address ?? ""} className="input" /></div>
      <div><label className="label">Ville</label><input name="city" defaultValue={clinic.city ?? ""} className="input" /></div>
      <div><label className="label">Téléphone</label><input name="phone" defaultValue={clinic.phone ?? ""} className="input" /></div>
      <div><label className="label">E-mail</label><input name="email" type="email" defaultValue={clinic.email ?? ""} className="input" /></div>
      <div><label className="label">NIF</label><input name="nif" defaultValue={clinic.nif ?? ""} className="input" /></div>
      <div className="grid grid-cols-2 gap-3">
        <div><label className="label">Ouverture</label><input name="workStart" type="time" defaultValue={clinic.workStart} className="input" /></div>
        <div><label className="label">Fermeture</label><input name="workEnd" type="time" defaultValue={clinic.workEnd} className="input" /></div>
      </div>
      <div className="sm:col-span-2 flex justify-end"><button className="btn-primary" disabled={pending}>Enregistrer</button></div>
    </form>
  );
}

type U = { id: string; name: string; email: string; role: Role; active: boolean; color: string; lastLoginAt: string | null; sessions: number; locked: boolean; isDemo: boolean; totpEnabled: boolean; commissionPct: number };

export function UsersPanel({ users, meId }: { users: U[]; meId: string }) {
  const { exec, pending } = useServerAction();
  const [create, setCreate] = useState(false);
  const [reset, setReset] = useState<U | null>(null);
  const [show, setShow] = useState(false);
  return (
    <div className="space-y-4">
      <div className="flex justify-between">
        <p className="text-sm text-ink-500">{users.length} comptes · un changement de rôle déconnecte l&apos;utilisateur pour appliquer ses nouveaux droits.</p>
        <button onClick={() => setCreate(true)} className="btn-primary"><UserPlus className="h-4 w-4" /> Ajouter</button>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {users.map((x, i) => (
          <motion.div key={x.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className={cn("card p-5", !x.active && "opacity-60")}>
            <div className="flex items-start gap-3">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-sm font-bold text-white" style={{ background: x.color }}>{initials(x.name)}</span>
              <div className="min-w-0 flex-1">
                <p className="flex items-center gap-2 font-bold text-ink-900">{x.name}{x.id === meId && <span className="chip bg-ink-100 text-ink-500">vous</span>}</p>
                <p className="truncate text-sm text-ink-500">{x.email}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <span className={cn("chip", ROLE_STYLE[x.role])}>{ROLE_LABEL[x.role]}</span>
                  {!x.active && <span className="chip bg-ink-200 text-ink-600">Désactivé</span>}
                  {x.locked && <span className="chip bg-coral-100 text-coral-700"><Lock className="h-3 w-3" /> Verrouillé</span>}
                  <span className="chip bg-mint-50 text-brand-700">{x.sessions} session{x.sessions > 1 ? "s" : ""}</span>
                  {x.totpEnabled && <span className="chip bg-brand-100 text-brand-800">2FA</span>}
                  {x.role === "dentist" && x.commissionPct > 0 && <span className="chip bg-coral-50 text-coral-700">Rétrocession {x.commissionPct} %</span>}
                </div>
                <p className="mt-2 text-xs text-ink-400">Dernière connexion : {x.lastLoginAt ? fmtDateTime(x.lastLoginAt) : "jamais"}</p>
              </div>
            </div>
            {x.id !== meId && (
              <div className="mt-4 flex flex-wrap gap-2 border-t border-ink-100 pt-4">
                <select disabled={pending} value={x.role} onChange={(e) => exec(() => setUserRole(x.id, e.target.value as Role))} className="input h-9 w-auto text-xs">
                  {(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}
                </select>
                <button disabled={pending} onClick={() => setReset(x)} className="btn-outline h-9 text-xs"><KeyRound className="h-3.5 w-3.5" /> Mot de passe</button>
                {x.totpEnabled && <button disabled={pending} onClick={() => exec(() => resetUserTotp(x.id))} className="btn-outline h-9 text-xs">Retirer la 2FA</button>}
                {x.role === "dentist" && (
                  <label className="flex items-center gap-1 text-xs text-ink-500">Rétro.
                    <input type="number" min={0} max={100} defaultValue={x.commissionPct} disabled={pending}
                      onBlur={(e) => { const v = Number(e.target.value); if (v !== x.commissionPct) exec(() => setUserCommission(x.id, v)); }}
                      className="input h-9 w-16 text-xs" aria-label="Pourcentage de rétrocession" /> %
                  </label>
                )}
                <button disabled={pending} onClick={() => exec(() => forceLogout(x.id))} className="btn-outline h-9 text-xs"><LogOut className="h-3.5 w-3.5" /> Déconnecter</button>
                <button disabled={pending} onClick={() => exec(() => setUserActive(x.id, !x.active))} className={cn("btn h-9 text-xs", x.active ? "bg-coral-50 text-coral-700 hover:bg-coral-100" : "bg-brand-50 text-brand-800")}>
                  <Power className="h-3.5 w-3.5" /> {x.active ? "Désactiver" : "Réactiver"}
                </button>
              </div>
            )}
          </motion.div>
        ))}
      </div>

      <Modal open={create} onClose={() => setCreate(false)} title="Nouvel utilisateur">
        <form className="space-y-4" action={(fd) => exec(() => createUser({
          name: String(fd.get("name")), email: String(fd.get("email")), role: String(fd.get("role")) as Role, password: String(fd.get("password")), color: String(fd.get("color")),
        }), { onDone: (r) => r.ok && setCreate(false) })}>
          <div><label className="label">Nom complet</label><input name="name" required className="input" placeholder="Dr. Amel Khelifi" /></div>
          <div><label className="label">E-mail</label><input name="email" type="email" required className="input" /></div>
          <div className="grid grid-cols-[1fr_auto] gap-3">
            <div><label className="label">Rôle</label><select name="role" className="input">{(Object.keys(ROLE_LABEL) as Role[]).map((r) => <option key={r} value={r}>{ROLE_LABEL[r]}</option>)}</select></div>
            <div><label className="label">Couleur</label><input name="color" type="color" defaultValue="#0fa394" className="h-10 w-14 cursor-pointer rounded-xl border border-ink-200" /></div>
          </div>
          <div>
            <label className="label">Mot de passe provisoire</label>
            <div className="relative">
              <input name="password" type={show ? "text" : "password"} required minLength={10} className="input pr-10" placeholder="10 caractères, lettres et chiffres" />
              <button type="button" onClick={() => setShow(!show)} className="absolute right-3 top-1/2 -translate-y-1/2 text-ink-400" aria-label="Afficher">{show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}</button>
            </div>
          </div>
          <button className="btn-primary w-full" disabled={pending}>Créer le compte</button>
        </form>
      </Modal>

      <Modal open={!!reset} onClose={() => setReset(null)} title={`Nouveau mot de passe · ${reset?.name ?? ""}`}>
        <form className="space-y-4" action={(fd) => { if (reset) exec(() => resetUserPassword(reset.id, String(fd.get("password"))), { onDone: (r) => r.ok && setReset(null) }); }}>
          <input name="password" type="text" required minLength={10} className="input" placeholder="10 caractères, lettres et chiffres" />
          <p className="text-xs text-ink-500">Toutes les sessions de cet utilisateur seront fermées.</p>
          <button className="btn-primary w-full" disabled={pending}>Réinitialiser</button>
        </form>
      </Modal>
    </div>
  );
}

export function ActsEditor({ acts }: { acts: schema["acts"][] }) {
  const { exec, pending } = useServerAction();
  const [edit, setEdit] = useState<Partial<schema["acts"]> | null>(null);
  const cats = [...new Set(acts.map((a) => a.category))];
  return (
    <div className="space-y-4">
      <div className="flex justify-between">
        <p className="text-sm text-ink-500">{acts.length} actes · les prix sont proposés automatiquement lors de la saisie et restent modifiables acte par acte.</p>
        <button onClick={() => setEdit({})} className="btn-primary"><Plus className="h-4 w-4" /> Nouvel acte</button>
      </div>
      {cats.map((c) => (
        <div key={c} className="card overflow-hidden">
          <div className="border-b border-ink-100 bg-ink-50/50 px-4 py-2.5 text-xs font-bold uppercase tracking-wide text-ink-500">{c}</div>
          <table className="table-base">
            <tbody>
              {acts.filter((a) => a.category === c).map((a) => (
                <tr key={a.id} className={cn(!a.active && "opacity-40")}>
                  <td className="w-24 font-mono text-xs text-ink-500">{a.code}</td>
                  <td className="font-medium">{a.name}</td>
                  <td className="text-right font-semibold tabular-nums">{formatDA(a.price)}</td>
                  <td className="w-40 text-right">
                    <button onClick={() => setEdit(a)} className="btn-ghost h-8 px-2" aria-label="Modifier"><Pencil className="h-3.5 w-3.5" /></button>
                    <button disabled={pending} onClick={() => exec(() => toggleAct(a.id, !a.active))} className="btn-ghost h-8 px-2 text-xs">{a.active ? "Retirer" : "Réactiver"}</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
      <Modal open={!!edit} onClose={() => setEdit(null)} title={edit?.id ? "Modifier l'acte" : "Nouvel acte"}>
        {edit && (
          <form className="grid grid-cols-2 gap-3" action={(fd) => exec(() => saveAct({
            id: edit.id ?? "", code: String(fd.get("code")), name: String(fd.get("name")), category: String(fd.get("category")), price: Number(fd.get("price")),
          }), { onDone: (r) => r.ok && setEdit(null) })}>
            <div><label className="label">Code</label><input name="code" required defaultValue={edit.code} className="input" /></div>
            <div><label className="label">Prix (DA)</label><input name="price" type="number" min={0} required defaultValue={edit.price} className="input" /></div>
            <div className="col-span-2"><label className="label">Libellé</label><input name="name" required defaultValue={edit.name} className="input" /></div>
            <div className="col-span-2"><label className="label">Catégorie</label><input name="category" list="act-cats" required defaultValue={edit.category} className="input" /><datalist id="act-cats">{cats.map((c) => <option key={c} value={c} />)}</datalist></div>
            <button className="btn-primary col-span-2" disabled={pending}>Enregistrer</button>
          </form>
        )}
      </Modal>
    </div>
  );
}

export function AiSettings({ enabled, configured, model }: { enabled: boolean; configured: boolean; model: string }) {
  const { exec, pending } = useServerAction();
  return (
    <div className="glass-strong max-w-3xl space-y-3 p-6">
      <label className="flex items-start justify-between gap-4">
        <span>
          <span className="block font-bold text-ink-950">Assistant IA (notes cliniques et explications patient)</span>
          <span className="mt-1 block text-sm text-ink-500">
            Transforme une dictée en note SOAP et rédige l&apos;explication d&apos;un plan de traitement en français ou en arabe.
            Les noms, téléphones et dates de naissance sont retirés avant l&apos;envoi ; chaque texte reste un brouillon que le praticien relit.
            Aucun diagnostic automatique.
          </span>
          <span className="mt-2 block text-xs text-ink-400">{configured ? `Modèle : ${model} via Vercel AI Gateway` : "Aucune clé AI Gateway sur ce serveur : sans clé, les fonctions marchent en mode simple (tri par mots-clés, modèle de texte)."}</span>
        </span>
        <input type="checkbox" checked={enabled} disabled={pending} onChange={(e) => exec(() => setAiEnabled(e.target.checked))} className="mt-1 h-5 w-5 shrink-0 accent-brand-600" />
      </label>
    </div>
  );
}

export function PaymentSettings({ hasKey, mode, origin, clinicId }: { hasKey: boolean; mode: "test" | "live"; origin: string; clinicId: string }) {
  const { exec, pending } = useServerAction();
  const [m, setM] = useState<"test" | "live">(mode);
  const [key, setKey] = useState("");
  return (
    <div className="glass-strong max-w-3xl space-y-4 p-6">
      <div>
        <p className="font-bold text-ink-950">Paiement en ligne des patients (Chargily Pay · CIB / Edahabia)</p>
        <p className="mt-1 text-sm text-ink-500">
          Les patients règlent leurs échéances depuis leur espace. L&apos;argent arrive directement sur le compte Chargily du cabinet ;
          le reçu numéroté est créé automatiquement. La clé secrète est chiffrée et n&apos;est plus jamais affichée.
        </p>
        <p className="mt-2 text-xs text-ink-400">État : {hasKey ? `activé (mode ${mode === "live" ? "réel" : "test"})` : "désactivé"} · Webhook à déclarer chez Chargily : <span className="font-mono">{origin}/api/portal/webhook/{clinicId}</span></p>
      </div>
      <form className="grid gap-3 sm:grid-cols-[auto_1fr_auto]" onSubmit={(e) => { e.preventDefault(); exec(() => savePaymentSettings({ key: key.trim() || undefined, mode: m }), { onDone: (r) => { if (r.ok) setKey(""); } }); }}>
        <select className="input" value={m} onChange={(e) => setM(e.target.value as "test" | "live")} aria-label="Mode">
          <option value="test">Mode test</option><option value="live">Mode réel</option>
        </select>
        <input className="input font-mono" type="password" autoComplete="off" placeholder={hasKey ? "Nouvelle clé (laisser vide pour garder l'actuelle)" : `${m}_sk_…`} value={key} onChange={(e) => setKey(e.target.value)} aria-label="Clé secrète Chargily" />
        <button className="btn-primary" disabled={pending}>Enregistrer</button>
      </form>
      {hasKey && <button className="btn-ghost h-9 text-coral-600" disabled={pending} onClick={() => { if (confirm("Désactiver le paiement en ligne ?")) exec(() => savePaymentSettings({ mode: m, clear: true })); }}>Désactiver le paiement en ligne</button>}
    </div>
  );
}
