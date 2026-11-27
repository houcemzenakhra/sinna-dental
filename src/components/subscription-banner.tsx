import Link from "next/link";
import { CreditCard } from "lucide-react";
import { subscriptionState, type SessionUser } from "@/lib/auth/session";

/** Shown to everyone in the clinic; only the owner gets the payment link. */
export function SubscriptionBanner({ user }: { user: SessionUser }) {
  const { status, until } = subscriptionState(user.clinic);
  const days = until ? Math.max(0, Math.ceil((until.getTime() - Date.now()) / 86400_000)) : 999;
  if (status !== "expired" && days > 7) return null;
  const expired = status === "expired";
  const enforced = process.env.BILLING_ENFORCE === "true";
  return (
    <div className={`mb-4 flex flex-wrap items-center gap-3 rounded-2xl px-4 py-3 text-sm font-medium ${expired ? "bg-coral-50 text-coral-800" : "bg-amber-50 text-amber-800"}`}>
      <CreditCard className="h-4 w-4" />
      {expired
        ? `L'abonnement du cabinet a expiré${enforced ? " : les données restent consultables, mais les modifications sont bloquées." : "."}`
        : `${status === "trial" ? "Essai gratuit" : "Abonnement"} : ${days} jour${days > 1 ? "s" : ""} restant${days > 1 ? "s" : ""}.`}
      {user.role === "owner" && <Link href="/app/billing" className="ml-auto rounded-xl bg-white px-3 py-1.5 font-semibold shadow-sm hover:shadow">Choisir une formule</Link>}
    </div>
  );
}
