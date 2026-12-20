"use client";

import { useState } from "react";
import QRCode from "qrcode";
import { Smartphone, MessageCircle, Copy, Ban, KeyRound } from "lucide-react";
import { useServerAction, useToast } from "@/components/ui";
import { fmtDateTime } from "@/lib/utils";
import { waLink } from "@/lib/reminder-text";
import { createPortalLink, revokePortal } from "@/app/app/patients/portal-actions";

export type PortalMeta = { createdAt: string; lastSeenAt: string | null } | null;

/** Dossier card: hands the patient a private link to their space (appointments, plan, balance, online payment). */
export function PortalCard({ patientId, firstName, phone, preferredLang, portal, canSend }: {
  patientId: string; firstName: string; phone: string | null; preferredLang: string; portal: PortalMeta; canSend: boolean;
}) {
  const { exec, pending } = useServerAction();
  const toast = useToast();
  const [link, setLink] = useState<{ url: string; qr: string } | null>(null);
  const msg = (url: string) => preferredLang === "ar"
    ? `مرحباً ${firstName}، هذا رابط فضائك الخاص بالعيادة (مواعيدك، علاجك، أقساطك): ${url} — احتفظ به ولا تشاركه.`
    : `Bonjour ${firstName}, voici le lien de votre espace patient (rendez-vous, soins, échéances) : ${url} — gardez-le pour vous.`;
  return (
    <div className="card p-5 lg:col-span-3">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h3 className="flex items-center gap-2 font-bold text-ink-950"><Smartphone className="h-4 w-4 text-brand-600" /> Espace patient</h3>
          <p className="text-sm text-ink-500">
            {portal ? `Lien actif depuis le ${fmtDateTime(portal.createdAt)}${portal.lastSeenAt ? ` · dernière visite ${fmtDateTime(portal.lastSeenAt)}` : " · pas encore ouvert"}`
              : "Le patient voit ses rendez-vous, son plan, son solde et paie ses échéances en ligne. Accès protégé par sa date de naissance."}
          </p>
        </div>
        {canSend && (
          <div className="flex gap-2">
            <button disabled={pending} className="btn-outline h-9" onClick={() => exec(() => createPortalLink(patientId), {
              onDone: async (r) => { if (r.ok && r.data?.url) setLink({ url: r.data.url, qr: await QRCode.toDataURL(r.data.url, { margin: 1, width: 220, color: { dark: "#10544f" } }) }); },
            })}><KeyRound className="h-4 w-4" /> {portal ? "Nouveau lien" : "Créer le lien"}</button>
            {portal && <button disabled={pending} className="btn-ghost h-9 text-coral-600" onClick={() => { if (confirm("Couper l'accès à l'espace patient ?")) exec(() => revokePortal(patientId), { onDone: () => setLink(null) }); }}>
              <Ban className="h-4 w-4" /> Couper</button>}
          </div>
        )}
      </div>
      {link && (
        <div className="mt-4 flex flex-col items-center gap-4 rounded-2xl bg-brand-50/60 p-4 sm:flex-row">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={link.qr} alt="QR code de l'espace patient" className="h-36 w-36 rounded-xl bg-white p-2" />
          <div className="min-w-0 flex-1 space-y-2">
            <p className="text-sm text-ink-600">Ce lien ne sera plus affiché : envoyez-le maintenant ou faites scanner le QR code. Un nouveau lien annule l&apos;ancien.</p>
            <p className="truncate rounded-lg bg-white px-3 py-2 font-mono text-xs text-ink-700">{link.url}</p>
            <div className="flex flex-wrap gap-2">
              {phone && <a href={waLink(phone, msg(link.url))} target="_blank" rel="noreferrer" className="btn-primary h-9"><MessageCircle className="h-4 w-4" /> WhatsApp</a>}
              <button className="btn-outline h-9" onClick={() => { navigator.clipboard.writeText(link.url); toast({ kind: "ok", text: "Lien copié" }); }}><Copy className="h-4 w-4" /> Copier</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
