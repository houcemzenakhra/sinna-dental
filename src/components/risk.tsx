"use client";

import { ShieldAlert, MessageCircle, CheckCircle2 } from "lucide-react";
import { useServerAction } from "@/components/ui";
import { cn } from "@/lib/utils";
import { RISK_LABEL, RISK_STYLE, type Risk } from "@/lib/noshow";
import { waLink } from "@/lib/reminder-text";
import { requestConfirmation, setAppointmentStatus } from "@/app/app/agenda/actions";

export function RiskBadge({ risk, compact }: { risk?: Risk | null; compact?: boolean }) {
  if (!risk || risk.level === "low") return null;
  return (
    <span className={cn("chip", RISK_STYLE[risk.level])} title={risk.reasons.join(" · ")}>
      <ShieldAlert className="h-3 w-3" />{compact ? `${risk.score}%` : `${RISK_LABEL[risk.level]} · ${risk.score}%`}
    </span>
  );
}

/** Risk explanation with the two actions that lower it: ask for confirmation, or mark confirmed. */
export function RiskPanel({ apptId, risk, status, canWrite }: { apptId: string; risk?: Risk | null; status: string; canWrite: boolean }) {
  const { exec, pending } = useServerAction();
  if (!risk || risk.score === 0) return null;
  return (
    <div className={cn("rounded-xl p-3 text-sm", risk.level === "high" ? "bg-coral-50" : risk.level === "medium" ? "bg-amber-50" : "bg-brand-50/60")}>
      <div className="flex items-center justify-between gap-2">
        <p className="font-semibold text-ink-900">Risque d&apos;absence : {risk.score}%</p>
        <RiskBadge risk={risk} compact />
      </div>
      {risk.reasons.length > 0 && <p className="mt-1 text-xs text-ink-600">{risk.reasons.join(" · ")}</p>}
      {canWrite && status !== "confirmed" && (
        <div className="mt-2 flex flex-wrap gap-2">
          <button disabled={pending} className="btn-outline h-8 text-xs" onClick={() => exec(() => requestConfirmation(apptId), {
            onDone: (r) => { if (r.ok && r.data) window.open(waLink(r.data.phone, r.data.text), "_blank"); },
          })}><MessageCircle className="h-3.5 w-3.5" /> Demander confirmation</button>
          <button disabled={pending} className="btn-ghost h-8 text-xs" onClick={() => exec(() => setAppointmentStatus(apptId, "confirmed"))}>
            <CheckCircle2 className="h-3.5 w-3.5" /> Patient a confirmé</button>
        </div>
      )}
    </div>
  );
}
