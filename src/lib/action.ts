import "server-only";
import { ZodError } from "zod";
import { ForbiddenError, SubscriptionError } from "@/lib/auth/session";

export type ActionResult = { ok: true; message?: string; id?: string; data?: any } | { ok: false; error: string };

/** Wraps a server action so validation and permission failures come back as messages, never stack traces. */
export async function run(fn: () => Promise<ActionResult | void>): Promise<ActionResult> {
  try {
    return (await fn()) ?? { ok: true };
  } catch (e) {
    if (e instanceof ZodError) return { ok: false, error: e.issues[0]?.message ?? "Données invalides" };
    if (e instanceof ForbiddenError) return { ok: false, error: "Votre rôle ne permet pas cette action." };
    if (e instanceof SubscriptionError) return { ok: false, error: e.message };
    if (e instanceof Error && (e.message.startsWith("Session") || e.message.startsWith("NEXT_"))) {
      if (e.message.startsWith("NEXT_")) throw e;
      return { ok: false, error: e.message };
    }
    if (e instanceof UserError) return { ok: false, error: e.message };
    console.error(e);
    return { ok: false, error: "Une erreur est survenue. Réessayez." };
  }
}

export class UserError extends Error {}

export function formToObject(fd: FormData) {
  const o: Record<string, string> = {};
  fd.forEach((v, k) => { if (typeof v === "string") o[k] = v.trim(); });
  return o;
}
