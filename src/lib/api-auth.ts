import "server-only";
import { NextResponse } from "next/server";
import { and, eq, isNull } from "drizzle-orm";
import { ZodError } from "zod";
import { db, schema } from "@/lib/db";
import { can, type Permission } from "@/lib/auth/rbac";
import { sha256, subscriptionState } from "@/lib/auth/session";
import type { Role } from "@/lib/db/schema";

export const TOKEN_PREFIX = "sk_sinna_";

export type ApiUser = { id: string; clinicId: string; role: Role; name: string; email: string; tokenId: string; expired: boolean };

class ApiError extends Error { constructor(public status: number, msg: string) { super(msg); } }

/** Resolves a personal API token (Authorization: Bearer sk_sinna_…) to its user, with the same RBAC as the web app. */
async function apiUser(req: Request): Promise<ApiUser> {
  const h = req.headers.get("authorization") ?? "";
  const m = h.match(/^Bearer (sk_sinna_[A-Za-z0-9_-]{30,80})$/);
  if (!m) throw new ApiError(401, "Missing or malformed bearer token");
  const [r] = await db.select({
    tokenId: schema.apiTokens.id, lastUsedAt: schema.apiTokens.lastUsedAt,
    id: schema.users.id, clinicId: schema.users.clinicId, role: schema.users.role, name: schema.users.name, email: schema.users.email, active: schema.users.active,
    plan: schema.clinics.plan, trialEndsAt: schema.clinics.trialEndsAt, paidUntil: schema.clinics.paidUntil, onboarded: schema.clinics.onboarded,
  }).from(schema.apiTokens)
    .innerJoin(schema.users, eq(schema.users.id, schema.apiTokens.userId))
    .innerJoin(schema.clinics, eq(schema.clinics.id, schema.users.clinicId))
    .where(and(eq(schema.apiTokens.tokenHash, await sha256(m[1])), isNull(schema.apiTokens.revokedAt))).limit(1);
  if (!r || !r.active) throw new ApiError(401, "Invalid or revoked token");
  if (!r.lastUsedAt || Date.now() - r.lastUsedAt.getTime() > 5 * 60_000) {
    await db.update(schema.apiTokens).set({ lastUsedAt: new Date() }).where(eq(schema.apiTokens.id, r.tokenId));
  }
  return { id: r.id, clinicId: r.clinicId, role: r.role, name: r.name, email: r.email, tokenId: r.tokenId, expired: subscriptionState(r).status === "expired" };
}

/** Wraps a v1 handler: authenticates, checks the permission, maps errors to JSON. */
export function api<C>(perm: Permission, fn: (u: ApiUser, req: Request, ctx: C) => Promise<unknown>) {
  return async (req: Request, ctx: C) => {
    try {
      const u = await apiUser(req);
      if (!can(u.role, perm)) throw new ApiError(403, `Role ${u.role} lacks permission ${perm}`);
      if (u.expired && process.env.BILLING_ENFORCE === "true" && !perm.endsWith(".read")) throw new ApiError(402, "Subscription expired: read-only");
      const data = await fn(u, req, ctx);
      return NextResponse.json({ data }, { headers: { "Cache-Control": "no-store" } });
    } catch (e) {
      if (e instanceof ApiError) return NextResponse.json({ error: e.message }, { status: e.status });
      if (e instanceof ZodError) return NextResponse.json({ error: "Invalid input", issues: e.issues.map((i) => ({ path: i.path.join("."), message: i.message })) }, { status: 422 });
      console.error(e);
      return NextResponse.json({ error: "Internal error" }, { status: 500 });
    }
  };
}

export const notFound = () => new ApiError(404, "Not found");
