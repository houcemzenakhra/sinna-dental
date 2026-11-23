import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, isNull } from "drizzle-orm";
import { db, schema } from "@/lib/db";
import { can, type Permission } from "./rbac";
import type { Role } from "@/lib/db/schema";

export const SESSION_COOKIE = "sinna_session";
const SESSION_HOURS = 12;

function toHex(buf: ArrayBuffer) {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function sha256(input: string) {
  return toHex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(input)));
}

function randomToken() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return Buffer.from(bytes).toString("base64url");
}

export async function createSession(userId: string, ip: string) {
  const token = randomToken();
  const h = await headers();
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 3600_000);
  await db.insert(schema.sessions).values({
    userId,
    tokenHash: await sha256(token),
    ip,
    userAgent: (h.get("user-agent") ?? "").slice(0, 200),
    expiresAt,
  });
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export type SessionUser = {
  id: string;
  sessionId: string;
  clinicId: string;
  clinicName: string;
  name: string;
  email: string;
  role: Role;
  color: string;
  isDemo: boolean;
};

/** Resolves the current user from the opaque session token. Cached per request. */
export const getSession = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const rows = await db
    .select({
      sessionId: schema.sessions.id,
      lastSeenAt: schema.sessions.lastSeenAt,
      id: schema.users.id,
      clinicId: schema.users.clinicId,
      name: schema.users.name,
      email: schema.users.email,
      role: schema.users.role,
      color: schema.users.color,
      active: schema.users.active,
      isDemo: schema.users.isDemo,
      clinicName: schema.clinics.name,
    })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.users.id, schema.sessions.userId))
    .innerJoin(schema.clinics, eq(schema.clinics.id, schema.users.clinicId))
    .where(and(
      eq(schema.sessions.tokenHash, await sha256(token)),
      isNull(schema.sessions.revokedAt),
      gt(schema.sessions.expiresAt, new Date()),
    ))
    .limit(1);
  const r = rows[0];
  if (!r || !r.active) return null;
  // Touch at most every 5 minutes to keep "last seen" useful without a write per request.
  if (Date.now() - new Date(r.lastSeenAt).getTime() > 5 * 60_000) {
    await db.update(schema.sessions).set({ lastSeenAt: new Date() }).where(eq(schema.sessions.id, r.sessionId));
  }
  return {
    id: r.id, sessionId: r.sessionId, clinicId: r.clinicId, clinicName: r.clinicName,
    name: r.name, email: r.email, role: r.role, color: r.color, isDemo: r.isDemo,
  };
});

export async function requireUser() {
  const u = await getSession();
  if (!u) redirect("/login");
  return u;
}

export class ForbiddenError extends Error {
  constructor(public perm: Permission) {
    super(`Accès refusé (${perm})`);
  }
}

/** For pages: redirect to the forbidden screen. */
export async function requirePage(perm: Permission) {
  const u = await requireUser();
  if (!can(u.role, perm)) redirect(`/app/forbidden?p=${encodeURIComponent(perm)}`);
  return u;
}

/** For server actions: throw so nothing is written. */
export async function requirePermission(perm: Permission) {
  const u = await getSession();
  if (!u) throw new Error("Session expirée, veuillez vous reconnecter.");
  if (!can(u.role, perm)) throw new ForbiddenError(perm);
  return u;
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.update(schema.sessions).set({ revokedAt: new Date() }).where(eq(schema.sessions.tokenHash, await sha256(token)));
  }
  jar.delete(SESSION_COOKIE);
}
