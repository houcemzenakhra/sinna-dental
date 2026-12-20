"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import { Bot, UserRound, Send, MessageCircle, FlaskConical, Settings2, Hand, Archive, PlayCircle, Link2, CheckCircle2, AlertTriangle, Copy } from "lucide-react";
import { Modal, useServerAction, useToast } from "@/components/ui";
import { cn, fmtDateTime, fmtTime } from "@/lib/utils";
import { waLink } from "@/lib/reminder-text";
import { markRead, saveAssistantSettings, setConversationStatus, simulate, staffReply } from "./actions";

type Msg = { id: string; author: string; body: string; action: string | null; error: string | null; at: string };
type Conv = { id: string; phone: string; name: string | null; status: string; unread: number; simulated: boolean; patientId: string | null; lastMessageAt: string; messages: Msg[] };

const STATUS: Record<string, [string, string]> = {
  bot: ["Assistant", "bg-mint-100 text-brand-800"],
  human: ["Équipe", "bg-coral-100 text-coral-700"],
  closed: ["Archivée", "bg-ink-100 text-ink-500"],
};
const ACTION_LABEL: Record<string, string> = {
  book: "Demande de RDV créée", waitlist: "Ajouté à la liste d'attente", confirm: "RDV confirmé", cancel: "RDV annulé", handoff: "Transmis à l'équipe",
  urgent: "Urgence : transmis à l'équipe", "book:taken": "Créneau déjà pris", slots: "Créneaux proposés", info: "Infos pratiques",
};
const pretty = (p: string) => (p.startsWith("213") ? "0" + p.slice(3) : p).replace(/(\d{4})(\d{2})(\d{2})(\d{2})/, "$1 $2 $3 $4");

export function WhatsAppView(p: {
  selected: string | null; connected: boolean; canSettings: boolean; webhookUrl: string;
  settings: { enabled: boolean; phoneNumberId: string; instructions: string; ai: boolean }; conversations: Conv[];
}) {
  const router = useRouter();
  const [sel, setSel] = useState(p.selected);
  const [draft, setDraft] = useState("");
  const [sim, setSim] = useState(false);
  const [settings, setSettings] = useState(false);
  const { exec, pending } = useServerAction();
  const current = p.conversations.find((c) => c.id === sel) ?? null;
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth" }); }, [sel, current?.messages.length]);
  useEffect(() => { if (current?.unread) exec(() => markRead(current.id)); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [current?.id]);
  // New messages arrive through the webhook: refresh the inbox every 15 s.
  useEffect(() => { const t = setInterval(() => router.refresh(), 15000); return () => clearInterval(t); }, [router]);

  const waiting = p.conversations.filter((c) => c.status === "human" && c.messages.at(-1)?.author === "patient").length;
  const handled = p.conversations.reduce((a, c) => a + c.messages.filter((m) => m.author === "bot").length, 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="page-title">Assistant WhatsApp</h1>
          <p className="mt-1 text-sm text-ink-500">L&apos;assistant répond 24h/24 : créneaux libres, demandes de rendez-vous, confirmations, annulations, horaires. Tout ce qui est médical ou urgent passe à l&apos;équipe.</p>
        </div>
        <div className="flex gap-2">
          <button onClick={() => setSim(true)} className="btn-outline"><PlayCircle className="h-4 w-4" /> Tester l&apos;assistant</button>
          {p.canSettings && <button onClick={() => setSettings(true)} className="btn-outline"><Settings2 className="h-4 w-4" /> Réglages</button>}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat l="État" v={p.settings.enabled ? (p.connected ? "Actif sur WhatsApp" : "Actif (mode test)") : "Désactivé"} good={p.settings.enabled} />
        <Stat l="Conversations en attente de l'équipe" v={String(waiting)} good={waiting === 0} />
        <Stat l="Réponses envoyées par l'assistant" v={String(handled)} good />
      </div>

      <div className="card grid min-h-[560px] overflow-hidden lg:grid-cols-[320px_1fr]">
        <div className="border-b border-ink-100 lg:border-b-0 lg:border-r">
          {p.conversations.length === 0 && <p className="p-8 text-center text-sm text-ink-400">Aucune conversation. Cliquez sur « Tester l&apos;assistant » pour essayer.</p>}
          <ul className="max-h-[620px] divide-y divide-ink-100 overflow-y-auto">
            {p.conversations.map((c) => (
              <li key={c.id}>
                <button onClick={() => setSel(c.id)} className={cn("flex w-full items-start gap-3 px-4 py-3 text-left transition", sel === c.id ? "bg-brand-50/70" : "hover:bg-ink-50")}>
                  <span className={cn("grid h-9 w-9 shrink-0 place-items-center rounded-full text-white", c.simulated ? "bg-ink-400" : "bg-gradient-to-br from-brand-400 to-brand-700")}>
                    {c.simulated ? <FlaskConical className="h-4 w-4" /> : <MessageCircle className="h-4 w-4" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="truncate font-semibold text-ink-900">{c.name && c.name !== "Test" ? c.name : pretty(c.phone)}</span>
                      <span className="shrink-0 text-[11px] text-ink-400">{fmtTime(c.lastMessageAt)}</span>
                    </span>
                    <span className="block truncate text-xs text-ink-500">{c.messages.at(-1)?.body}</span>
                    <span className="mt-1 flex gap-1.5">
                      <span className={cn("chip", STATUS[c.status]?.[1])}>{STATUS[c.status]?.[0]}</span>
                      {c.simulated && <span className="chip bg-ink-100 text-ink-500">Test</span>}
                      {c.unread > 0 && <span className="chip bg-coral-500 text-white">{c.unread}</span>}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div className="flex min-h-[560px] flex-col">
          {current ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-100 px-5 py-3">
                <div>
                  <p className="font-bold text-ink-950">{current.name && current.name !== "Test" ? current.name : pretty(current.phone)}</p>
                  <p className="text-xs text-ink-500">{pretty(current.phone)}{current.patientId && <> · <Link href={`/app/patients/${current.patientId}`} className="text-brand-700 hover:underline">dossier patient</Link></>}</p>
                </div>
                <div className="flex gap-2">
                  {current.status !== "human" && <button disabled={pending} onClick={() => exec(() => setConversationStatus(current.id, "human"))} className="btn-outline h-8 text-xs"><Hand className="h-3.5 w-3.5" /> Prendre la main</button>}
                  {current.status !== "bot" && <button disabled={pending} onClick={() => exec(() => setConversationStatus(current.id, "bot"))} className="btn-outline h-8 text-xs"><Bot className="h-3.5 w-3.5" /> Rendre à l&apos;assistant</button>}
                  {current.status !== "closed" && <button disabled={pending} onClick={() => exec(() => setConversationStatus(current.id, "closed"))} className="btn-ghost h-8 text-xs"><Archive className="h-3.5 w-3.5" /></button>}
                </div>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto bg-[radial-gradient(circle_at_1px_1px,#e7f1ef_1px,transparent_0)] p-5 [background-size:18px_18px]">
                <AnimatePresence initial={false}>
                  {current.messages.map((m) => <Bubble key={m.id} m={m} />)}
                </AnimatePresence>
                <div ref={end} />
              </div>
              <form className="flex gap-2 border-t border-ink-100 p-3" onSubmit={(e) => {
                e.preventDefault();
                const text = draft;
                exec(() => staffReply(current.id, text), { onDone: (r) => { if (r.ok) { setDraft(""); if (r.data?.manual) window.open(waLink(r.data.phone, text), "_blank"); } } });
              }}>
                <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder={current.status === "bot" ? "Répondre vous-même (l'assistant s'arrête)" : "Votre réponse"} className="input" />
                <button disabled={pending || !draft.trim()} className="btn-primary shrink-0"><Send className="h-4 w-4" /></button>
              </form>
            </>
          ) : <p className="m-auto text-sm text-ink-400">Sélectionnez une conversation.</p>}
        </div>
      </div>

      <Simulator open={sim} onClose={() => setSim(false)} onDone={(id) => { setSel(id); setSim(false); }} />
      {p.canSettings && <SettingsModal open={settings} onClose={() => setSettings(false)} initial={p.settings} webhookUrl={p.webhookUrl} connected={p.connected} />}
    </div>
  );
}

function Stat({ l, v, good }: { l: string; v: string; good: boolean }) {
  return (
    <div className="card p-5">
      <span className={cn("inline-block h-1.5 w-10 rounded-full", good ? "bg-gradient-to-r from-mint-300 to-brand-600" : "bg-gradient-to-r from-coral-300 to-coral-600")} />
      <p className="mt-3 text-xl font-extrabold text-ink-950">{v}</p>
      <p className="text-sm text-ink-500">{l}</p>
    </div>
  );
}

function Bubble({ m }: { m: Msg }) {
  const mine = m.author !== "patient";
  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={cn("flex", mine ? "justify-end" : "justify-start")}>
      <div className={cn("max-w-[78%] rounded-2xl px-3.5 py-2 text-sm shadow-sm", mine ? (m.author === "bot" ? "rounded-br-md bg-brand-600 text-white" : "rounded-br-md bg-coral-500 text-white") : "rounded-bl-md bg-white text-ink-900")}>
        <p dir="auto" className="whitespace-pre-line">{m.body}</p>
        <p className={cn("mt-1 flex items-center justify-end gap-1 text-[10px]", mine ? "text-white/75" : "text-ink-400")}>
          {m.author === "bot" ? <Bot className="h-3 w-3" /> : m.author === "staff" ? <UserRound className="h-3 w-3" /> : null}
          {m.action && ACTION_LABEL[m.action] && <span className="rounded bg-white/20 px-1">{ACTION_LABEL[m.action]}</span>}
          {fmtDateTime(m.at)}
          {m.error && <AlertTriangle className="h-3 w-3" aria-label={m.error} />}
        </p>
      </div>
    </motion.div>
  );
}

function Simulator({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: (id: string) => void }) {
  const [phone, setPhone] = useState("0550000001");
  const [text, setText] = useState("Bonjour, je voudrais un rendez-vous");
  const { exec, pending } = useServerAction();
  const samples = ["Bonjour, je voudrais un rendez-vous", "Vous êtes où ? Quels horaires ?", "Oui je confirme", "J'ai très mal à une dent, c'est gonflé", "سلام، نحب نحجز موعد", "C'est combien un détartrage ?"];
  return (
    <Modal open={open} onClose={onClose} title="Tester l'assistant">
      <form className="space-y-3" onSubmit={(e) => { e.preventDefault(); exec(() => simulate(phone, text), { onDone: (r) => { if (r.ok && r.id) onDone(r.id); } }); }}>
        <p className="text-sm text-ink-500">Écrivez comme un patient. Rien n&apos;est envoyé sur WhatsApp : la conversation apparaît dans la boîte, marquée « Test ». Avec le numéro d&apos;un patient existant, l&apos;assistant retrouve son prochain rendez-vous.</p>
        <div><label className="label">Numéro du patient</label><input value={phone} onChange={(e) => setPhone(e.target.value)} className="input" /></div>
        <div><label className="label">Message</label><textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} className="input" dir="auto" /></div>
        <div className="flex flex-wrap gap-1.5">{samples.map((s) => <button key={s} type="button" onClick={() => setText(s)} className="chip cursor-pointer bg-ink-50 text-ink-600 hover:bg-brand-50" dir="auto">{s}</button>)}</div>
        <div className="flex justify-end"><button disabled={pending} className="btn-primary"><Send className="h-4 w-4" /> Envoyer</button></div>
      </form>
    </Modal>
  );
}

function SettingsModal({ open, onClose, initial, webhookUrl, connected }: {
  open: boolean; onClose: () => void; initial: { enabled: boolean; phoneNumberId: string; instructions: string; ai: boolean }; webhookUrl: string; connected: boolean;
}) {
  const [enabled, setEnabled] = useState(initial.enabled);
  const { exec, pending } = useServerAction();
  const toast = useToast();
  return (
    <Modal open={open} onClose={onClose} title="Réglages de l'assistant WhatsApp" wide>
      <form className="space-y-4" onSubmit={(e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        exec(() => saveAssistantSettings({ enabled, phoneNumberId: String(fd.get("pnid")), instructions: String(fd.get("instructions")) }), { onDone: (r) => { if (r.ok) onClose(); } });
      }}>
        <label className="flex items-center justify-between gap-4 rounded-xl border border-ink-100 p-4">
          <span><span className="block font-semibold text-ink-900">Réponses automatiques</span>
            <span className="text-sm text-ink-500">{initial.ai ? "Conversation naturelle avec l'assistant IA du cabinet." : "Mode simple par mots-clés (activez l'assistant IA dans Paramètres pour des réponses naturelles)."}</span></span>
          <input type="checkbox" checked={enabled} onChange={(e) => setEnabled(e.target.checked)} className="h-5 w-5 accent-brand-600" />
        </label>
        <div><label className="label">Informations à donner aux patients</label>
          <textarea name="instructions" rows={4} maxLength={2000} defaultValue={initial.instructions} className="input"
            placeholder="Parking gratuit derrière la pharmacie. Paiement CIB et BaridiMob acceptés. Consultation : 1 500 DA. Le Dr Benali consulte le samedi matin…" /></div>
        <div className="rounded-xl bg-ink-50 p-4 text-sm">
          <p className="flex items-center gap-2 font-semibold text-ink-900"><Link2 className="h-4 w-4" /> Connexion au numéro WhatsApp du cabinet {connected && <CheckCircle2 className="h-4 w-4 text-brand-600" />}</p>
          <ol className="mt-2 list-decimal space-y-1 pl-5 text-ink-600">
            <li>Dans Meta Business, ajoutez le numéro du cabinet à l&apos;application WhatsApp de Sinna.</li>
            <li>Collez ci-dessous son « Phone number ID ».</li>
            <li>Webhook (déjà configuré côté Sinna) : <code className="break-all">{webhookUrl}</code> <button type="button" onClick={() => { navigator.clipboard.writeText(webhookUrl); toast({ kind: "ok", text: "Adresse copiée" }); }} className="inline-flex align-middle text-brand-700"><Copy className="h-3.5 w-3.5" /></button></li>
          </ol>
          <input name="pnid" defaultValue={initial.phoneNumberId} placeholder="Phone number ID (ex. 106540352242922)" className="input mt-3 bg-white" inputMode="numeric" />
        </div>
        <div className="flex justify-end gap-2"><button type="button" onClick={onClose} className="btn-ghost">Annuler</button><button disabled={pending} className="btn-primary">Enregistrer</button></div>
      </form>
    </Modal>
  );
}
