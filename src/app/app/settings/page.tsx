import Link from "next/link";
import { asc, desc, eq, gt, and, isNull } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { can, PERMISSIONS, ROLE_LABEL, ROLE_PERMISSIONS } from "@/lib/auth/rbac";
import { db, schema as s } from "@/lib/db";
import { cn, fmtDateTime } from "@/lib/utils";
import { ActsEditor, AiSettings, ClinicForm, PaymentSettings, UsersPanel } from "./settings-view";
import { AI_MODEL, aiAvailable } from "@/lib/ai";
import { headers } from "next/headers";
import { Check, Minus } from "lucide-react";
import { FadeIn } from "@/components/ui";

export const metadata = { title: "Paramètres" };

const TABS = [
  ["clinic", "Cabinet", "settings.manage"],
  ["users", "Utilisateurs & rôles", "users.manage"],
  ["acts", "Tarifs des actes", "settings.manage"],
  ["audit", "Journal d'audit", "audit.read"],
] as const;

export default async function Settings({ searchParams }: { searchParams: Promise<{ tab?: string; q?: string }> }) {
  const u = await requirePage("settings.manage");
  const sp = await searchParams;
  const allowed = TABS.filter((t) => can(u.role, t[2]));
  const tab = allowed.find((t) => t[0] === sp.tab)?.[0] ?? allowed[0][0];

  return (
    <div className="space-y-6">
      <div><h1 className="page-title">Paramètres</h1><p className="mt-1 text-sm text-ink-500">Réservé au titulaire du cabinet.</p></div>
      <div className="flex gap-1 overflow-x-auto rounded-2xl bg-white/60 p-1 backdrop-blur">
        {allowed.map(([k, l]) => (
          <Link key={k} href={`/app/settings?tab=${k}`} className={cn("shrink-0 rounded-xl px-4 py-2.5 text-sm font-semibold transition", tab === k ? "bg-white text-brand-800 shadow-glass" : "text-ink-500 hover:text-ink-800")}>{l}</Link>
        ))}
      </div>
      <FadeIn>
        {tab === "clinic" && <ClinicTab clinicId={u.clinicId} />}
        {tab === "users" && <UsersTab clinicId={u.clinicId} meId={u.id} />}
        {tab === "acts" && <ActsTab clinicId={u.clinicId} />}
        {tab === "audit" && <AuditTab clinicId={u.clinicId} q={sp.q ?? ""} />}
      </FadeIn>
    </div>
  );
}

async function ClinicTab({ clinicId }: { clinicId: string }) {
  const [c] = await db.select().from(s.clinics).where(eq(s.clinics.id, clinicId));
  const h = await headers();
  const oidc = h.get("x-vercel-oidc-token");
  const origin = process.env.APP_URL || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  return (
    <div className="space-y-6">
      <div className="glass-strong max-w-3xl p-6"><ClinicForm clinic={c} /></div>
      <AiSettings enabled={c.aiEnabled} configured={aiAvailable(oidc)} model={AI_MODEL} />
      <div className="glass-strong max-w-3xl space-y-3 p-6">
        <p className="font-bold text-ink-950">Exporter les données du cabinet</p>
        <p className="text-sm text-ink-500">Fichiers CSV lisibles dans Excel. Vos données vous appartiennent : chaque export est tracé dans le journal d&apos;audit.</p>
        <div className="flex flex-wrap gap-2">
          {[["patients", "Patients"], ["treatments", "Soins"], ["payments", "Paiements"]].map(([k, l]) => (
            <a key={k} href={`/api/export/${k}`} className="btn-outline h-9">{l} (CSV)</a>
          ))}
        </div>
      </div>
      <PaymentSettings hasKey={!!c.chargilyKeyEnc} mode={c.chargilyMode === "live" ? "live" : "test"} origin={origin} clinicId={clinicId} />
    </div>
  );
}

async function UsersTab({ clinicId, meId }: { clinicId: string; meId: string }) {
  const [users, sessions] = await Promise.all([
    db.select({ id: s.users.id, name: s.users.name, email: s.users.email, role: s.users.role, active: s.users.active, color: s.users.color,
      lastLoginAt: s.users.lastLoginAt, lockedUntil: s.users.lockedUntil, isDemo: s.users.isDemo, totpEnabled: s.users.totpEnabled, commissionPct: s.users.commissionPct })
      .from(s.users).where(eq(s.users.clinicId, clinicId)).orderBy(asc(s.users.name)),
    db.select({ userId: s.sessions.userId }).from(s.sessions).innerJoin(s.users, eq(s.users.id, s.sessions.userId))
      .where(and(eq(s.users.clinicId, clinicId), isNull(s.sessions.revokedAt), gt(s.sessions.expiresAt, new Date()))),
  ]);
  const active = new Map<string, number>();
  sessions.forEach((x) => active.set(x.userId, (active.get(x.userId) ?? 0) + 1));
  const roles = Object.keys(ROLE_LABEL) as (keyof typeof ROLE_LABEL)[];
  return (
    <div className="space-y-6">
      <UsersPanel meId={meId} users={users.map((x) => ({ ...x, sessions: active.get(x.id) ?? 0, lastLoginAt: x.lastLoginAt?.toISOString() ?? null, locked: !!x.lockedUntil && x.lockedUntil > new Date() }))} />
      <div className="card overflow-x-auto">
        <div className="border-b border-ink-100 p-4"><h3 className="font-bold text-ink-950">Matrice des permissions</h3><p className="text-xs text-ink-500">Appliquée côté serveur à chaque page et chaque action.</p></div>
        <table className="table-base">
          <thead><tr><th>Permission</th>{roles.map((r) => <th key={r} className="text-center">{ROLE_LABEL[r]}</th>)}</tr></thead>
          <tbody>
            {(Object.keys(PERMISSIONS) as (keyof typeof PERMISSIONS)[]).map((p) => (
              <tr key={p}>
                <td><p className="font-medium text-ink-800">{PERMISSIONS[p]}</p><p className="font-mono text-[11px] text-ink-400">{p}</p></td>
                {roles.map((r) => (
                  <td key={r} className="text-center">
                    {ROLE_PERMISSIONS[r].includes(p)
                      ? <span className="inline-grid h-6 w-6 place-items-center rounded-full bg-brand-100 text-brand-700"><Check className="h-3.5 w-3.5" /></span>
                      : <Minus className="mx-auto h-4 w-4 text-ink-200" />}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

async function ActsTab({ clinicId }: { clinicId: string }) {
  const acts = await db.select().from(s.acts).where(eq(s.acts.clinicId, clinicId)).orderBy(asc(s.acts.category), asc(s.acts.price));
  return <ActsEditor acts={acts} />;
}

const ACTION_LABEL: Record<string, string> = {
  "auth.login": "Connexion", "auth.logout": "Déconnexion", "auth.login_failed": "Échec de connexion", "auth.locked": "Compte verrouillé",
  "patient.view": "Consultation dossier", "patient.create": "Création patient", "patient.update": "Modification patient",
  "payment.create": "Encaissement", "chart.add": "Schéma dentaire", "treatment.done": "Acte réalisé", "user.role": "Changement de rôle",
};

async function AuditTab({ clinicId, q }: { clinicId: string; q: string }) {
  const rows = await db.select({ a: s.auditLogs, name: s.users.name }).from(s.auditLogs).leftJoin(s.users, eq(s.users.id, s.auditLogs.userId))
    .where(eq(s.auditLogs.clinicId, clinicId)).orderBy(desc(s.auditLogs.createdAt)).limit(400);
  const list = q ? rows.filter((r) => r.a.action.startsWith(q)) : rows;
  const filters = [["", "Tout"], ["auth", "Connexions"], ["patient", "Patients"], ["payment", "Paiements"], ["user", "Utilisateurs"], ["chart", "Clinique"]];
  return (
    <div className="card overflow-hidden">
      <div className="flex flex-wrap gap-2 border-b border-ink-100 p-4">
        {filters.map(([k, l]) => <Link key={k} href={`/app/settings?tab=audit&q=${k}`} className={cn("chip py-1", q === k ? "bg-brand-600 text-white" : "bg-ink-100 text-ink-600")}>{l}</Link>)}
        <span className="ml-auto text-xs text-ink-400">400 derniers événements · horodatés et non modifiables depuis l&apos;application</span>
      </div>
      <div className="overflow-x-auto">
        <table className="table-base">
          <thead><tr><th>Date</th><th>Utilisateur</th><th>Action</th><th>Détails</th><th>IP</th></tr></thead>
          <tbody>
            {list.map(({ a, name }) => (
              <tr key={a.id}>
                <td className="whitespace-nowrap text-ink-500">{fmtDateTime(a.createdAt)}</td>
                <td className="font-medium">{name ?? "—"}</td>
                <td><span className={cn("chip", a.action.includes("fail") || a.action.includes("lock") ? "bg-coral-100 text-coral-700" : "bg-ink-100 text-ink-700")}>{ACTION_LABEL[a.action] ?? a.action}</span></td>
                <td className="max-w-sm truncate text-ink-500">{a.details ?? "—"}</td>
                <td className="font-mono text-xs text-ink-400">{a.ip ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
