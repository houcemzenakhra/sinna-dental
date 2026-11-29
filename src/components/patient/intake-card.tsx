"use client";

import { useState } from "react";
import QRCode from "qrcode";
import { ClipboardList, Send, MessageCircle, Copy, Eye, AlertTriangle, Printer } from "lucide-react";
import { Modal, useServerAction, useToast } from "@/components/ui";
import { cn, fmtDate, fmtDateTime } from "@/lib/utils";
import { TEXT_FIELDS, YES_NO, alertsFrom } from "@/lib/intake";
import { waLink } from "@/lib/reminder-text";
import { createIntakeLink } from "@/app/app/patients/intake-actions";

export type IntakeMeta = { id: string; status: string; lang: string; createdAt: string; submittedAt: string | null; expiresAt: string;
  signedName: string | null; answers: Record<string, string | boolean> | null; signature: string | null };

export function IntakeCard({ patientId, firstName, phone, preferredLang, forms, canSend }: {
  patientId: string; firstName: string; phone: string | null; preferredLang: string; forms: IntakeMeta[]; canSend: boolean;
}) {
  const { exec, pending } = useServerAction();
  const toast = useToast();
  const [link, setLink] = useState<{ url: string; qr: string } | null>(null);
  const [view, setView] = useState<IntakeMeta | null>(null);
  const last = forms.find((f) => f.status === "submitted");
  const alerts = last?.answers ? alertsFrom(last.answers) : [];
  const msg = (url: string) => preferredLang === "ar"
    ? `مرحباً ${firstName}، يرجى ملء الاستبيان الطبي قبل موعدك: ${url}`
    : `Bonjour ${firstName}, merci de remplir votre questionnaire médical avant votre rendez-vous : ${url}`;

  return (
    <div className="card p-5 lg:col-span-3">
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h3 className="flex items-center gap-2 font-bold text-ink-950"><ClipboardList className="h-4 w-4 text-brand-600" /> Questionnaire médical & consentement</h3>
          <p className="text-sm text-ink-500">{last ? `Rempli et signé le ${fmtDate(last.submittedAt)} par ${last.signedName}` : "Le patient le remplit sur son téléphone ; les réponses s'ajoutent au dossier."}</p>
        </div>
        {canSend && (
          <button disabled={pending} className="btn-outline h-9" onClick={() => exec(() => createIntakeLink(patientId, preferredLang === "ar" ? "ar" : "fr"), {
            onDone: async (r) => { if (r.ok && r.data?.url) setLink({ url: r.data.url, qr: await QRCode.toDataURL(r.data.url, { margin: 1, width: 220, color: { dark: "#10544f" } }) }); },
          })}><Send className="h-4 w-4" /> Envoyer le questionnaire</button>
        )}
      </div>
      {alerts.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-coral-50 px-3 py-2 text-sm text-coral-700">
          <AlertTriangle className="h-4 w-4" />{alerts.map((a) => <span key={a} className="chip bg-white text-coral-700">{a}</span>)}
        </div>
      )}
      {forms.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {forms.slice(0, 5).map((f) => (
            <li key={f.id} className="flex items-center justify-between gap-3 text-sm">
              <span className="text-ink-600">Envoyé le {fmtDate(f.createdAt)} · {f.lang === "ar" ? "arabe" : "français"}</span>
              <span className="flex items-center gap-2">
                <span className={cn("chip", f.status === "submitted" ? "bg-brand-100 text-brand-800" : f.status === "pending" && new Date(f.expiresAt) > new Date() ? "bg-amber-100 text-amber-800" : "bg-ink-100 text-ink-500")}>
                  {f.status === "submitted" ? "Signé" : f.status === "pending" && new Date(f.expiresAt) > new Date() ? "En attente" : "Expiré"}</span>
                {f.status === "submitted" && <button onClick={() => setView(f)} className="btn-ghost h-7 px-2 text-xs"><Eye className="h-3.5 w-3.5" /> Voir</button>}
              </span>
            </li>
          ))}
        </ul>
      )}

      <Modal open={!!link} onClose={() => setLink(null)} title="Questionnaire prêt à envoyer">
        {link && (
          <div className="space-y-4 text-center">
            <img src={link.qr} alt="QR code du questionnaire" className="mx-auto h-44 w-44 rounded-xl border border-ink-100" />
            <p className="text-sm text-ink-500">Le patient scanne le code en salle d&apos;attente, ou reçoit le lien par WhatsApp. Valable 7 jours, une seule fois.</p>
            <p className="break-all rounded-xl bg-ink-50 px-3 py-2 font-mono text-xs text-ink-600">{link.url}</p>
            <div className="flex justify-center gap-2">
              <button className="btn-outline" onClick={() => { navigator.clipboard.writeText(link.url); toast({ kind: "ok", text: "Lien copié" }); }}><Copy className="h-4 w-4" /> Copier</button>
              {phone && <a className="btn-primary" target="_blank" rel="noreferrer" href={waLink(phone, msg(link.url))}><MessageCircle className="h-4 w-4" /> WhatsApp</a>}
            </div>
          </div>
        )}
      </Modal>

      <Modal open={!!view} onClose={() => setView(null)} title={view ? `Questionnaire du ${fmtDateTime(view.submittedAt!)}` : ""} wide>
        {view?.answers && (
          <div className="space-y-4 print:text-black">
            <div className="grid gap-x-6 gap-y-1.5 sm:grid-cols-2">
              {YES_NO.map((q) => (
                <div key={q.key} className="flex justify-between gap-3 border-b border-ink-100 py-1 text-sm">
                  <span className="text-ink-600">{q.fr}</span>
                  <b className={view.answers![q.key] === true ? "text-coral-600" : view.answers![q.key] === false ? "text-ink-500" : "text-ink-300"}>
                    {view.answers![q.key] === true ? "Oui" : view.answers![q.key] === false ? "Non" : "—"}</b>
                </div>
              ))}
            </div>
            {TEXT_FIELDS.filter((f) => view.answers![f.key]).map((f) => (
              <div key={f.key}><p className="label">{f.fr}</p><p className="text-sm text-ink-800">{String(view.answers![f.key])}</p></div>
            ))}
            <div className="flex items-end justify-between gap-4 border-t border-ink-100 pt-4">
              <div><p className="label">Signé par</p><p className="font-semibold">{view.signedName}</p></div>
              {view.signature && <img src={view.signature} alt="Signature du patient" className="h-20 rounded-lg border border-ink-100 bg-white" />}
            </div>
            <div className="flex justify-end print:hidden"><button onClick={() => window.print()} className="btn-outline"><Printer className="h-4 w-4" /> Imprimer</button></div>
          </div>
        )}
      </Modal>
    </div>
  );
}
