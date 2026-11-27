import { and, desc, eq, gt, isNull } from "drizzle-orm";
import { requireUser } from "@/lib/auth/session";
import { PERMISSIONS, ROLE_LABEL, ROLE_PERMISSIONS, ROLE_STYLE } from "@/lib/auth/rbac";
import { db, schema as s } from "@/lib/db";
import { cn, initials } from "@/lib/utils";
import { FadeIn } from "@/components/ui";
import { PasswordForm, SessionList, TwoFactorCard, ApiTokens } from "./account-view";

export const metadata = { title: "Mon compte" };

export default async function Account() {
  const u = await requireUser();
  const sessions = await db.select({ id: s.sessions.id, ip: s.sessions.ip, ua: s.sessions.userAgent, createdAt: s.sessions.createdAt, lastSeenAt: s.sessions.lastSeenAt })
    .from(s.sessions).where(and(eq(s.sessions.userId, u.id), isNull(s.sessions.revokedAt), gt(s.sessions.expiresAt, new Date())))
    .orderBy(desc(s.sessions.lastSeenAt));
  const tokens = await db.select({ id: s.apiTokens.id, name: s.apiTokens.name, createdAt: s.apiTokens.createdAt, lastUsedAt: s.apiTokens.lastUsedAt })
    .from(s.apiTokens).where(and(eq(s.apiTokens.userId, u.id), isNull(s.apiTokens.revokedAt))).orderBy(desc(s.apiTokens.createdAt));
  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <h1 className="page-title">Mon compte</h1>
      <FadeIn className="glass-strong flex items-center gap-4 p-6">
        <span className="grid h-16 w-16 place-items-center rounded-2xl text-xl font-extrabold text-white shadow-lift" style={{ background: u.color }}>{initials(u.name)}</span>
        <div>
          <p className="text-xl font-bold text-ink-950">{u.name}</p>
          <p className="text-sm text-ink-500">{u.email} · {u.clinicName}</p>
          <span className={cn("chip mt-2", ROLE_STYLE[u.role])}>{ROLE_LABEL[u.role]}</span>
        </div>
      </FadeIn>
      <div className="grid gap-6 md:grid-cols-2">
        <FadeIn delay={0.05} className="card p-6"><h2 className="mb-4 font-bold text-ink-950">Changer de mot de passe</h2><PasswordForm demo={u.isDemo && process.env.DEMO_MODE === "true"} /></FadeIn>
        <FadeIn delay={0.1} className="card p-6"><h2 className="mb-4 font-bold text-ink-950">Appareils connectés</h2>
          <SessionList current={u.sessionId} sessions={sessions.map((x) => ({ ...x, createdAt: x.createdAt.toISOString(), lastSeenAt: x.lastSeenAt.toISOString() }))} />
        </FadeIn>
      </div>
      <div className="grid gap-6 md:grid-cols-2">
        <FadeIn delay={0.12} className="card p-6">
          <h2 className="mb-4 font-bold text-ink-950">Double authentification (2FA)</h2>
          <TwoFactorCard enabled={u.totpEnabled} demo={u.isDemo && process.env.DEMO_MODE === "true"} />
        </FadeIn>
        <FadeIn delay={0.14} className="card p-6">
          <h2 className="mb-4 font-bold text-ink-950">Jetons d&apos;accès API</h2>
          <ApiTokens tokens={tokens.map((t) => ({ ...t, createdAt: t.createdAt.toISOString(), lastUsedAt: t.lastUsedAt?.toISOString() ?? null }))} />
        </FadeIn>
      </div>
      <FadeIn delay={0.15} className="card p-6">
        <h2 className="mb-3 font-bold text-ink-950">Mes autorisations</h2>
        <div className="flex flex-wrap gap-2">{ROLE_PERMISSIONS[u.role].map((p) => <span key={p} className="chip bg-brand-50 text-brand-800">{PERMISSIONS[p]}</span>)}</div>
      </FadeIn>
    </div>
  );
}
