"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { CalendarDays, CheckCircle2, X, Wallet, ClipboardList, Pill, Receipt, Languages, Loader2, Phone, MapPin, CreditCard, Lock, PartyPopper, AlertTriangle, CalendarPlus } from "lucide-react";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";
import { cancelAppointment, confirmAppointment, payInstallmentOnline, verifyIdentity } from "./actions";

type Lang = "fr" | "ar";
const T = {
  fr: {
    hello: "Bonjour", title: "Mon espace patient", lock: "Pour protéger votre dossier, confirmez votre identité.",
    birth: "Votre date de naissance (JJ/MM/AAAA)", file: "Votre numéro de dossier (sur vos reçus)", open: "Ouvrir mon espace",
    next: "Mes prochains rendez-vous", none: "Aucun rendez-vous à venir.", book: "Prendre rendez-vous", confirm: "Je confirme", cancel: "Annuler",
    confirmed: "Confirmé", toConfirm: "À confirmer", callToCancel: "Moins de 24 h : appelez le cabinet pour annuler", sure: "Annuler ce rendez-vous ?",
    plan: "Mon plan de traitement", done: "Fait", planned: "Prévu", progress: "En cours",
    balance: "Mon compte", billed: "Soins réalisés", paidL: "Réglé", due: "Reste à payer",
    schedule: "Mon échéancier", payNow: "Payer", paidI: "Payée", payWith: "Payer l'échéance de", cib: "Carte CIB", edahabia: "Carte Edahabia",
    payOffline: "Le paiement en ligne n'est pas activé : réglez au cabinet.", secure: "Paiement sécurisé Chargily, versé directement au cabinet.",
    receipts: "Mes reçus", rx: "Mes ordonnances", visits: "Mes dernières visites", install: "Astuce : ajoutez cette page à votre écran d'accueil pour la retrouver comme une application.",
    paidOk: "Merci ! Votre paiement est enregistré. Le reçu apparaît dans quelques instants.", paidKo: "Le paiement n'a pas abouti. Vous pouvez réessayer ou payer au cabinet.",
  },
  ar: {
    hello: "مرحبا", title: "فضائي الخاص", lock: "لحماية ملفك، يرجى تأكيد هويتك.",
    birth: "تاريخ ميلادك (يوم/شهر/سنة)", file: "رقم ملفك (مكتوب على الوصل)", open: "الدخول",
    next: "مواعيدي القادمة", none: "لا توجد مواعيد قادمة.", book: "حجز موعد", confirm: "أؤكد", cancel: "إلغاء",
    confirmed: "مؤكد", toConfirm: "في انتظار التأكيد", callToCancel: "أقل من 24 ساعة: اتصل بالعيادة للإلغاء", sure: "إلغاء هذا الموعد؟",
    plan: "خطة علاجي", done: "منجز", planned: "مبرمج", progress: "جارٍ",
    balance: "حسابي", billed: "العلاجات المنجزة", paidL: "المدفوع", due: "المتبقي",
    schedule: "أقساطي", payNow: "ادفع", paidI: "مدفوع", payWith: "دفع قسط بقيمة", cib: "بطاقة CIB", edahabia: "بطاقة الذهبية",
    payOffline: "الدفع الإلكتروني غير مفعّل: ادفع في العيادة.", secure: "دفع آمن عبر Chargily، يُحوَّل مباشرة إلى العيادة.",
    receipts: "وصولاتي", rx: "وصفاتي الطبية", visits: "زياراتي الأخيرة", install: "نصيحة: أضف هذه الصفحة إلى شاشتك الرئيسية لتجدها كتطبيق.",
    paidOk: "شكراً! تم تسجيل الدفع. سيظهر الوصل بعد لحظات.", paidKo: "لم يتم الدفع. يمكنك المحاولة مجدداً أو الدفع في العيادة.",
  },
};
const da = (n: number) => new Intl.NumberFormat("fr-DZ").format(n).replace(/[  ]/g, " ") + " DA";
const when = (iso: string, lang: Lang) => new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ" : "fr-FR", { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Africa/Algiers" }).format(new Date(iso));
const day = (iso: string, lang: Lang) => new Intl.DateTimeFormat(lang === "ar" ? "ar-DZ" : "fr-FR", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Algiers" }).format(new Date(iso));

function Shell({ lang, setLang, children }: { lang: Lang; setLang: (l: Lang) => void; children: React.ReactNode }) {
  return (
    <main dir={lang === "ar" ? "rtl" : "ltr"} className={cn("min-h-screen bg-mesh px-4 pb-16 pt-6", lang === "ar" && "font-arabic")}>
      <div className="mx-auto max-w-xl space-y-4">
        <div className="flex items-center justify-between">
          <Logo />
          <button onClick={() => setLang(lang === "fr" ? "ar" : "fr")} className="btn-outline h-9"><Languages className="h-4 w-4" />{lang === "fr" ? "العربية" : "Français"}</button>
        </div>
        {children}
      </div>
    </main>
  );
}

export function VerifyView({ token, clinic, byBirthDate, lang: initial }: { token: string; clinic: string; byBirthDate: boolean; lang: Lang }) {
  const [lang, setLang] = useState<Lang>(initial);
  const t = T[lang];
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Shell lang={lang} setLang={setLang}>
      <motion.form initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass-strong space-y-4 p-6" action={(fd) => {
        setError(null);
        start(async () => { const r = await verifyIdentity(token, String(fd.get("answer") ?? "")); if (r.ok) router.refresh(); else setError(r.error ?? "Erreur"); });
      }}>
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-700 text-white"><Lock className="h-6 w-6" /></span>
        <div><p className="text-xs font-semibold uppercase tracking-wide text-brand-600">{clinic}</p><h1 className="text-2xl font-bold text-ink-950">{t.title}</h1>
          <p className="mt-1 text-sm text-ink-500">{t.lock}</p></div>
        <div><label className="label" htmlFor="answer">{byBirthDate ? t.birth : t.file}</label>
          <input id="answer" name="answer" required dir="ltr" inputMode="numeric" placeholder={byBirthDate ? "12/03/1988" : "1042"} className="input" autoComplete="bday" /></div>
        {error && <p role="alert" className="rounded-xl bg-coral-50 px-3 py-2 text-sm text-coral-700">{error}</p>}
        <button disabled={pending} className="btn-primary w-full">{pending && <Loader2 className="h-4 w-4 animate-spin" />}{t.open}</button>
      </motion.form>
    </Shell>
  );
}

type Item = { label: string; tooth: number | null; price: number; status: string };
export function PortalView(p: {
  token: string; paid: boolean | null; lang: Lang;
  clinic: { name: string; phone: string | null; address: string | null; city: string | null; payOnline: boolean; bookUrl: string | null };
  patient: { firstName: string; lastName: string };
  upcoming: { id: string; startsAt: string; type: string; status: string; dentist: string | null; canCancel: boolean }[];
  past: { id: string; startsAt: string; type: string }[];
  plans: { id: string; title: string; status: string; items: Item[] }[];
  balance: { billed: number; paid: number; due: number };
  schedules: { id: string; label: string; total: number; installments: { id: string; seq: number; dueDate: string; amount: number; paid: boolean }[] }[];
  payments: { receiptNo: number; amount: number; method: string; createdAt: string }[];
  prescriptions: { items: { drug: string; dosage?: string; duration?: string }[]; createdAt: string }[];
}) {
  const [lang, setLang] = useState<Lang>(p.lang);
  const t = T[lang];
  const [pay, setPay] = useState<{ id: string; amount: number } | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const router = useRouter();
  const act = (fn: () => Promise<{ ok: boolean; error?: string; url?: string }>) => start(async () => {
    setMsg(null);
    const r = await fn();
    if (r.url) { window.location.href = r.url; return; }
    if (!r.ok) setMsg(r.error ?? "Erreur"); else router.refresh();
  });
  const today = new Date().toISOString().slice(0, 10);

  return (
    <Shell lang={lang} setLang={setLang}>
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass-strong p-6">
        <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">{p.clinic.name}</p>
        <h1 className="mt-1 text-2xl font-bold text-ink-950">{t.hello} {p.patient.firstName}</h1>
        <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-500">
          {p.clinic.phone && <a href={`tel:${p.clinic.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1.5"><Phone className="h-4 w-4" />{p.clinic.phone}</a>}
          {p.clinic.address && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" />{[p.clinic.address, p.clinic.city].filter(Boolean).join(", ")}</span>}
        </div>
      </motion.div>

      {p.paid !== null && <p className={cn("flex items-center gap-2 rounded-2xl px-4 py-3 text-sm", p.paid ? "bg-brand-50 text-brand-800" : "bg-coral-50 text-coral-700")}>
        {p.paid ? <PartyPopper className="h-5 w-5" /> : <AlertTriangle className="h-5 w-5" />}{p.paid ? t.paidOk : t.paidKo}</p>}
      {msg && <p role="alert" className="rounded-2xl bg-coral-50 px-4 py-3 text-sm text-coral-700">{msg}</p>}

      <Section icon={CalendarDays} title={t.next}>
        {p.upcoming.length === 0 && <p className="text-sm text-ink-400">{t.none}</p>}
        {p.upcoming.map((a) => (
          <div key={a.id} className="rounded-xl border border-ink-100 bg-white p-4">
            <div className="flex items-start justify-between gap-3">
              <div><p className="font-semibold capitalize text-ink-900">{when(a.startsAt, lang)}</p><p className="text-sm text-ink-500">{a.type}{a.dentist ? ` · ${a.dentist}` : ""}</p></div>
              <span className={cn("chip shrink-0", a.status === "confirmed" ? "bg-brand-100 text-brand-800" : "bg-amber-100 text-amber-800")}>{a.status === "confirmed" ? t.confirmed : t.toConfirm}</span>
            </div>
            <div className="mt-3 flex flex-wrap gap-2">
              {a.status === "booked" && <button disabled={pending} onClick={() => act(() => confirmAppointment(p.token, a.id))} className="btn-primary h-9"><CheckCircle2 className="h-4 w-4" />{t.confirm}</button>}
              {a.canCancel ? <button disabled={pending} onClick={() => { if (confirm(t.sure)) act(() => cancelAppointment(p.token, a.id)); }} className="btn-ghost h-9 text-coral-600"><X className="h-4 w-4" />{t.cancel}</button>
                : <p className="text-xs text-ink-400">{t.callToCancel}</p>}
            </div>
          </div>
        ))}
        {p.clinic.bookUrl && <a href={p.clinic.bookUrl} className="btn-outline w-full"><CalendarPlus className="h-4 w-4" />{t.book}</a>}
      </Section>

      <Section icon={Wallet} title={t.balance}>
        <div className="grid grid-cols-3 gap-2 text-center">
          {[[t.billed, p.balance.billed, "text-ink-900"], [t.paidL, p.balance.paid, "text-brand-700"], [t.due, p.balance.due, p.balance.due ? "text-coral-600" : "text-ink-900"]].map(([l, v, c]) => (
            <div key={l as string} className="rounded-xl bg-white p-3"><p className={cn("text-lg font-extrabold tabular-nums", c as string)} dir="ltr">{da(v as number)}</p><p className="text-xs text-ink-500">{l}</p></div>
          ))}
        </div>
      </Section>

      {p.schedules.length > 0 && (
        <Section icon={CreditCard} title={t.schedule}>
          {p.schedules.map((sc) => {
            const firstOpen = sc.installments.find((i) => !i.paid);
            return (
              <div key={sc.id} className="rounded-xl border border-ink-100 bg-white p-4">
                <p className="font-semibold text-ink-900">{sc.label} · <span dir="ltr">{da(sc.total)}</span></p>
                <ul className="mt-2 space-y-1.5">
                  {sc.installments.map((i) => (
                    <li key={i.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className={cn(i.paid && "text-ink-400 line-through", !i.paid && i.dueDate < today && "font-semibold text-coral-600")}>{day(i.dueDate, lang)} · <span dir="ltr">{da(i.amount)}</span></span>
                      {i.paid ? <span className="chip bg-brand-100 text-brand-800">{t.paidI}</span>
                        : i.id === firstOpen?.id && p.clinic.payOnline ? <button onClick={() => setPay({ id: i.id, amount: i.amount })} className="btn-primary h-8 text-xs">{t.payNow}</button> : null}
                    </li>
                  ))}
                </ul>
                {!p.clinic.payOnline && <p className="mt-2 text-xs text-ink-400">{t.payOffline}</p>}
              </div>
            );
          })}
          {pay && (
            <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="rounded-xl border-2 border-brand-200 bg-white p-4">
              <p className="font-semibold text-ink-900">{t.payWith} <span dir="ltr">{da(pay.amount)}</span></p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                {(["cib", "edahabia"] as const).map((m) => (
                  <button key={m} disabled={pending} onClick={() => act(() => payInstallmentOnline(p.token, pay.id, m, lang))} className="btn-outline">
                    {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <CreditCard className="h-4 w-4" />}{m === "cib" ? t.cib : t.edahabia}</button>
                ))}
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-xs text-ink-500"><Lock className="h-3 w-3" />{t.secure}</p>
            </motion.div>
          )}
        </Section>
      )}

      {p.plans.length > 0 && (
        <Section icon={ClipboardList} title={t.plan}>
          {p.plans.map((pl) => (
            <div key={pl.id} className="rounded-xl border border-ink-100 bg-white p-4">
              <p className="font-semibold text-ink-900">{pl.title}</p>
              <ul className="mt-2 space-y-1 text-sm">
                {pl.items.map((it, i) => (
                  <li key={i} className="flex justify-between gap-2">
                    <span>{it.label}{it.tooth ? ` · ${it.tooth}` : ""}</span>
                    <span className={cn("chip", it.status === "done" ? "bg-brand-100 text-brand-800" : it.status === "in_progress" ? "bg-sky-100 text-sky-800" : "bg-ink-100 text-ink-600")}>
                      {it.status === "done" ? t.done : it.status === "in_progress" ? t.progress : t.planned}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </Section>
      )}

      {p.prescriptions.length > 0 && (
        <Section icon={Pill} title={t.rx}>
          {p.prescriptions.map((r, i) => (
            <div key={i} className="rounded-xl border border-ink-100 bg-white p-4 text-sm">
              <p className="text-xs text-ink-400">{day(r.createdAt, lang)}</p>
              {r.items.map((it, j) => <p key={j} dir="ltr" className="text-start"><b>{it.drug}</b>{it.dosage ? ` · ${it.dosage}` : ""}{it.duration ? ` · ${it.duration}` : ""}</p>)}
            </div>
          ))}
        </Section>
      )}

      {p.payments.length > 0 && (
        <Section icon={Receipt} title={t.receipts}>
          <ul className="divide-y divide-ink-100 rounded-xl border border-ink-100 bg-white text-sm">
            {p.payments.map((x) => <li key={x.receiptNo} className="flex justify-between px-4 py-2"><span>n° {x.receiptNo} · {day(x.createdAt, lang)}</span><b dir="ltr">{da(x.amount)}</b></li>)}
          </ul>
        </Section>
      )}

      {p.past.length > 0 && (
        <Section icon={CalendarDays} title={t.visits}>
          <ul className="space-y-1 text-sm text-ink-600">{p.past.map((a) => <li key={a.id}>{day(a.startsAt, lang)} · {a.type}</li>)}</ul>
        </Section>
      )}
      <p className="text-center text-xs text-ink-400">{t.install}</p>
    </Shell>
  );
}

function Section({ icon: Icon, title, children }: { icon: typeof Wallet; title: string; children: React.ReactNode }) {
  return (
    <motion.section initial={{ opacity: 0, y: 10 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} className="glass space-y-3 p-5">
      <h2 className="flex items-center gap-2 font-bold text-ink-950"><Icon className="h-5 w-5 text-brand-600" />{title}</h2>
      {children}
    </motion.section>
  );
}
