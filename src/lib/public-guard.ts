import "server-only";
import { createHash } from "node:crypto";
import { clientIp } from "./audit";

/** A salted hash of the caller's IP: enough to rate-limit public forms without storing the address. */
export async function ipFingerprint() {
  const ip = await clientIp();
  return createHash("sha256").update(`${ip}|${process.env.AUTH_SECRET ?? "sinna"}`).digest("hex").slice(0, 32);
}
