import "server-only";
import { createHash } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { and, eq, isNull } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";

export const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");
export const validToken = (t: string) => /^[A-Za-z0-9_-]{30,64}$/.test(t);
export const MAX_ATTEMPTS = 6;

function key() {
  const sec = process.env.AUTH_SECRET;
  if (!sec && process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET is not set");
  return new TextEncoder().encode(`${sec ?? "dev-only-secret-change-me-0123456789"}|portal`);
}
const COOKIE = "sinna_portal";

export async function findLink(token: string) {
  if (!validToken(token)) return null;
  const [l] = await db.select().from(s.portalLinks).where(and(eq(s.portalLinks.tokenHash, hashToken(token)), isNull(s.portalLinks.revokedAt)));
  return l ?? null;
}

export async function openSession(linkId: string) {
  const jwt = await new SignJWT({ lid: linkId }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("30d").sign(key());
  (await cookies()).set(COOKIE, jwt, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/p", maxAge: 30 * 86400 });
}

/** The link the visitor proved they own, if the cookie matches this token's link. */
export async function sessionFor(token: string) {
  const link = await findLink(token);
  if (!link) return null;
  const c = (await cookies()).get(COOKIE)?.value;
  if (!c) return { link, verified: false as const };
  try {
    const { payload } = await jwtVerify(c, key(), { algorithms: ["HS256"] });
    return { link, verified: payload.lid === link.id };
  } catch {
    return { link, verified: false as const };
  }
}

export { checkIdentity } from "./portal-rules";
