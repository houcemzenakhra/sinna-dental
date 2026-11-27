import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

/** Short-lived signed cookie between the password step and the 2FA code step. */
const COOKIE = "sinna_2fa";

function key() {
  const s = process.env.AUTH_SECRET;
  if (!s && process.env.NODE_ENV === "production") throw new Error("AUTH_SECRET is not set");
  return new TextEncoder().encode(s ?? "dev-only-secret-change-me-0123456789");
}

export async function setPending2fa(userId: string) {
  const jwt = await new SignJWT({ uid: userId }).setProtectedHeader({ alg: "HS256" }).setIssuedAt().setExpirationTime("5m").sign(key());
  (await cookies()).set(COOKIE, jwt, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 300 });
}

export async function readPending2fa() {
  const t = (await cookies()).get(COOKIE)?.value;
  if (!t) return null;
  try {
    const { payload } = await jwtVerify(t, key(), { algorithms: ["HS256"] });
    return typeof payload.uid === "string" ? payload.uid : null;
  } catch {
    return null;
  }
}

export async function clearPending2fa() {
  (await cookies()).delete(COOKIE);
}
