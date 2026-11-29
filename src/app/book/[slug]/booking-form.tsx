"use client";

import { useState, useTransition } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { CalendarCheck2, Clock, MapPin, Phone, Hourglass, CheckCircle2, Languages, Loader2 } from "lucide-react";
import { Logo } from "@/components/logo";
import { cn } from "@/lib/utils";
import type { DaySlots } from "@/lib/booking";
import { requestBooking } from "./actions";

const T = {
  fr: {
    title: "Prendre rendez-vous", pick: "Choisissez un jour", time: "Choisissez une heure", none: "Plus de créneau ce jour-là.",
    asap: "Aucun créneau ne vous convient ?", asapBtn: "M'inscrire sur la liste d'attente", asapHint: "Le cabinet vous appelle dès qu'une place se libère.",
    flex: "Vos disponibilités (ex. les matins, après 16h)", first: "Prénom", last: "Nom", phone: "Mobile", reason: "Motif (facultatif)",
    reasonPh: "Contrôle, douleur, détartrage…", send: "Envoyer la demande", back: "Retour aux créneaux",
    okBooking: "Demande envoyée", okWait: "Vous êtes sur la liste d'attente",
    okText: "Le cabinet confirme votre rendez-vous par téléphone ou WhatsApp. Gardez votre téléphone à portée de main.",
    chosen: "Créneau choisi", privacy: "Vos informations servent uniquement à organiser votre rendez-vous (loi 18-07).",
  },
  ar: {
    title: "حجز موعد", pick: "اختر اليوم", time: "اختر الساعة", none: "لا توجد مواعيد متاحة في هذا اليوم.",
    asap: "لا يناسبك أي موعد؟", asapBtn: "سجّلني في قائمة الانتظار", asapHint: "سيتصل بك العيادة فور توفر مكان.",
    flex: "أوقاتك المناسبة (مثلاً صباحاً، بعد الرابعة)", first: "الاسم", last: "اللقب", phone: "رقم الهاتف", reason: "سبب الزيارة (اختياري)",
    reasonPh: "فحص، ألم، تنظيف…", send: "إرسال الطلب", back: "العودة إلى المواعيد",
    okBooking: "تم إرسال الطلب", okWait: "تم تسجيلك في قائمة الانتظار",
    okText: "ستؤكد العيادة موعدك عبر الهاتف أو واتساب. أبقِ هاتفك قريباً منك.",
    chosen: "الموعد المختار", privacy: "تُستعمل معلوماتك فقط لتنظيم موعدك (القانون 18-07).",
  },
};

export function BookingForm({ slug, clinic, days }: {
  slug: string; clinic: { name: string; address: string; phone: string | null; message: string | null }; days: DaySlots[];
}) {
  const [lang, setLang] = useState<"fr" | "ar">("fr");
  const t = T[lang];
  const firstOpen = days.findIndex((d) => d.slots.length > 0);
  const [day, setDay] = useState(Math.max(0, firstOpen));
  const [time, setTime] = useState<string | null>(null);
  const [waitlist, setWaitlist] = useState(firstOpen < 0);
  const [done, setDone] = useState<null | "booking" | "waitlist">(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const showForm = waitlist || time;

  function submit(fd: FormData) {
    setError(null);
    start(async () => {
      const r = await requestBooking({
        slug, waitlist, date: waitlist ? "" : days[day].date, time: waitlist ? "" : time ?? "",
        firstName: String(fd.get("firstName") ?? ""), lastName: String(fd.get("lastName") ?? ""), phone: String(fd.get("phone") ?? ""),
        reason: String(fd.get("reason") ?? ""), flexibility: String(fd.get("flexibility") ?? ""), website: String(fd.get("website") ?? ""),
      });
      if (r.ok) setDone(r.kind); else setError(r.error);
    });
  }

  return (
    <main dir={lang === "ar" ? "rtl" : "ltr"} className={cn("relative min-h-screen overflow-hidden bg-mesh px-4 py-8", lang === "ar" && "font-arabic")}>
      <div className="pointer-events-none absolute -left-24 top-1/4 h-96 w-96 animate-blob rounded-full bg-mint-300/40 blur-3xl" />
      <div className="pointer-events-none absolute right-0 top-0 h-80 w-80 animate-blob rounded-full bg-coral-300/30 blur-3xl [animation-delay:-6s]" />
      <div className="relative mx-auto max-w-2xl space-y-5">
        <div className="flex items-center justify-between">
          <Logo />
          <button onClick={() => setLang(lang === "fr" ? "ar" : "fr")} className="btn-outline h-9"><Languages className="h-4 w-4" />{lang === "fr" ? "العربية" : "Français"}</button>
        </div>

        <div className="glass-strong p-6">
          <p className="text-xs font-semibold uppercase tracking-wide text-brand-600">{t.title}</p>
          <h1 className="mt-1 text-2xl font-bold text-ink-950">{clinic.name}</h1>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm text-ink-500">
            {clinic.address && <span className="inline-flex items-center gap-1.5"><MapPin className="h-4 w-4" />{clinic.address}</span>}
            {clinic.phone && <a href={`tel:${clinic.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1.5 hover:text-brand-700"><Phone className="h-4 w-4" />{clinic.phone}</a>}
          </div>
          {clinic.message && <p className="mt-3 rounded-xl bg-brand-50 px-3 py-2 text-sm text-brand-800">{clinic.message}</p>}
        </div>

        <AnimatePresence mode="wait">
          {done ? (
            <motion.div key="done" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} className="glass-strong p-8 text-center">
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring", delay: 0.1 }}
                className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-glow">
                <CheckCircle2 className="h-8 w-8" />
              </motion.div>
              <h2 className="mt-4 text-xl font-bold text-ink-950">{done === "booking" ? t.okBooking : t.okWait}</h2>
              {done === "booking" && time && <p className="mt-1 font-semibold text-brand-700">{days[day].label} · {time}</p>}
              <p className="mx-auto mt-3 max-w-sm text-sm text-ink-500">{t.okText}</p>
            </motion.div>
          ) : !showForm ? (
            <motion.div key="slots" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="glass-strong space-y-5 p-6">
              <div>
                <p className="label flex items-center gap-1.5"><CalendarCheck2 className="h-3.5 w-3.5" />{t.pick}</p>
                <div className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
                  {days.map((d, i) => (
                    <button key={d.date} onClick={() => { setDay(i); setTime(null); }} disabled={!d.slots.length}
                      className={cn("shrink-0 rounded-xl border px-3 py-2 text-left text-sm transition disabled:opacity-40",
                        i === day ? "border-brand-500 bg-brand-600 text-white shadow-glow" : "border-ink-200 bg-white/70 hover:border-brand-300")}>
                      <span className="block font-semibold">{d.label.split(" ")[0]}</span>
                      <span className="block text-xs opacity-80">{d.label.split(" ").slice(1).join(" ")} · {d.slots.length}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <p className="label flex items-center gap-1.5"><Clock className="h-3.5 w-3.5" />{t.time}</p>
                {days[day]?.slots.length ? (
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-6">
                    {days[day].slots.map((s) => (
                      <motion.button whileTap={{ scale: 0.95 }} key={s} onClick={() => setTime(s)}
                        className="rounded-xl border border-ink-200 bg-white/80 py-2 text-sm font-semibold tabular-nums text-ink-800 transition hover:border-mint-400 hover:bg-mint-50">
                        {s}
                      </motion.button>
                    ))}
                  </div>
                ) : <p className="text-sm text-ink-400">{t.none}</p>}
              </div>
              <div className="flex flex-col items-start gap-2 rounded-xl border border-dashed border-coral-300 bg-coral-50/60 p-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="font-semibold text-ink-900">{t.asap}</p>
                  <p className="text-xs text-ink-500">{t.asapHint}</p>
                </div>
                <button onClick={() => setWaitlist(true)} className="btn-accent h-9 shrink-0"><Hourglass className="h-4 w-4" />{t.asapBtn}</button>
              </div>
            </motion.div>
          ) : (
            <motion.form key="form" action={submit} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="glass-strong space-y-4 p-6">
              <div className="flex items-center justify-between rounded-xl bg-brand-50 px-4 py-3">
                <div>
                  <p className="text-xs font-semibold uppercase text-brand-600">{waitlist ? t.asapBtn : t.chosen}</p>
                  {!waitlist && <p className="font-bold text-brand-800">{days[day].label} · {time}</p>}
                </div>
                {firstOpen >= 0 && <button type="button" onClick={() => { setTime(null); setWaitlist(false); }} className="btn-ghost h-8 text-xs">{t.back}</button>}
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div><label className="label" htmlFor="firstName">{t.first}</label><input id="firstName" name="firstName" required minLength={2} maxLength={40} className="input" autoComplete="given-name" /></div>
                <div><label className="label" htmlFor="lastName">{t.last}</label><input id="lastName" name="lastName" required minLength={2} maxLength={40} className="input" autoComplete="family-name" /></div>
              </div>
              <div><label className="label" htmlFor="phone">{t.phone}</label><input id="phone" name="phone" required inputMode="tel" dir="ltr" placeholder="0550 12 34 56" className="input" autoComplete="tel" /></div>
              <div><label className="label" htmlFor="reason">{t.reason}</label><input id="reason" name="reason" maxLength={200} placeholder={t.reasonPh} className="input" /></div>
              {waitlist && <div><label className="label" htmlFor="flexibility">{t.flex}</label><input id="flexibility" name="flexibility" maxLength={80} className="input" /></div>}
              <input name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
              {error && <p role="alert" className="rounded-xl bg-coral-50 px-3 py-2 text-sm text-coral-700">{error}</p>}
              <button disabled={pending} className="btn-primary w-full">{pending && <Loader2 className="h-4 w-4 animate-spin" />}{t.send}</button>
              <p className="text-center text-xs text-ink-400">{t.privacy}</p>
            </motion.form>
          )}
        </AnimatePresence>
        <p className="text-center text-xs text-ink-400">Propulsé par Sinna</p>
      </div>
    </main>
  );
}
