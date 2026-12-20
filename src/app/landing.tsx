"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useScroll, useTransform } from "framer-motion";
import {
  CalendarDays, Stethoscope, Wallet, ShieldCheck, FlaskConical, BarChart3, FileText, ArrowRight, Check, Lock, History, UserCog,
  Sparkles, MapPin, MessageCircle, Smartphone, Globe, Banknote, CreditCard, Building2, Languages, Wifi, Bot, AlertTriangle, ShieldPlus,
  Upload, SlidersHorizontal, GraduationCap, ChevronDown, Calculator, Clock, Plus, Minus, Rocket, Send, Phone, CheckCheck,
} from "lucide-react";
import { Logo, ToothMark } from "@/components/logo";
import { PLANS } from "@/lib/billing";
import { COPY, type Lang } from "@/components/landing/copy";
import { cn } from "@/lib/utils";

const FEATURE_ICONS = [CalendarDays, Stethoscope, Sparkles, FileText, Globe, Bot, Smartphone, AlertTriangle, ShieldPlus, Building2, FlaskConical, BarChart3];
const DZ_ICONS = [CalendarDays, Banknote, CreditCard, Building2, Languages, Wifi];
const HYG_ICONS = [ShieldPlus, AlertTriangle, UserCog, Lock, History, ShieldCheck];
const STEP_ICONS = [Upload, SlidersHorizontal, GraduationCap];
const reveal = { initial: { opacity: 0, y: 24 }, whileInView: { opacity: 1, y: 0 }, viewport: { once: true, margin: "-60px" }, transition: { duration: 0.6, ease: [0.22, 1, 0.36, 1] } };
const fmt = (n: number) => new Intl.NumberFormat("fr-FR").format(Math.round(n)).replace(/[  ]/g, " ");
const SALES_WA = process.env.NEXT_PUBLIC_SALES_WHATSAPP?.replace(/\D/g, "") || null;

function Chip({ children, tone = "mint" }: { children: React.ReactNode; tone?: "mint" | "coral" | "white" }) {
  return <p className={cn("chip", tone === "mint" && "bg-mint-100 text-brand-800", tone === "coral" && "bg-coral-100 text-coral-700", tone === "white" && "bg-white/80 text-brand-700 shadow-sm")}>{children}</p>;
}
function Heading({ chip, title, sub, icon: Icon = Sparkles }: { chip: string; title: string; sub?: string; icon?: typeof Sparkles }) {
  return (
    <motion.div {...reveal} className="mx-auto max-w-2xl text-center">
      <Chip><Icon className="h-3.5 w-3.5" /> {chip}</Chip>
      <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-ink-950 md:text-4xl">{title}</h2>
      {sub && <p className="mt-4 text-lg text-ink-600">{sub}</p>}
    </motion.div>
  );
}

export function Landing({ lang = "fr" }: { lang?: Lang }) {
  const t = COPY[lang];
  const rtl = lang === "ar";
  const other = rtl ? "/" : "/ar";
  const { scrollY } = useScroll();
  const y1 = useTransform(scrollY, [0, 600], [0, -60]);
  const [wide, setWide] = useState(false);
  useEffect(() => {
    const m = window.matchMedia("(min-width: 1024px)");
    const on = () => setWide(m.matches); on();
    m.addEventListener("change", on); return () => m.removeEventListener("change", on);
  }, []);

  return (
    <div dir={rtl ? "rtl" : "ltr"} lang={lang} className={cn("relative overflow-hidden bg-mesh", rtl && "font-arabic")}>
      <div className="pointer-events-none absolute inset-0 grid-fade" />
      <header className="sticky top-0 z-40 border-b border-white/50 bg-white/60 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-3.5">
          <Link href={rtl ? "/ar" : "/"} aria-label="Sinna"><Logo /></Link>
          <nav className="hidden items-center gap-7 text-sm font-semibold text-ink-600 lg:flex">
            {[["#features", t.nav.features], ["#patients", t.nav.patients], ["#algerie", t.nav.algeria], ["#pricing", t.nav.pricing], ["#faq", t.nav.faq]].map(([h, l]) => (
              <a key={h} href={h} className="hover:text-brand-700">{l}</a>
            ))}
          </nav>
          <div className="flex items-center gap-2">
            <Link href={other} hrefLang={rtl ? "fr" : "ar"} className={cn("btn-ghost h-10 whitespace-nowrap px-3 text-sm", !rtl && "font-arabic")}><Languages className="h-4 w-4" />{t.nav.lang}</Link>
            <Link href="/login" className="btn-primary hidden h-10 whitespace-nowrap px-4 text-sm sm:inline-flex">{t.nav.demo}</Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative z-10 mx-auto grid max-w-7xl items-center gap-12 px-6 pb-20 pt-12 lg:grid-cols-[1.05fr_1fr] lg:pt-16">
        <div>
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
            <Chip tone="white"><MapPin className="h-3.5 w-3.5 text-coral-500" /> {t.hero.chip}</Chip>
          </motion.div>
          <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }}
            className="text-5xl font-extrabold leading-[1.08] tracking-tight text-ink-950 md:text-6xl lg:text-7xl">
            {t.hero.t1} <span className="relative inline-block"><span className="text-gradient">{t.hero.t2}</span>
              <svg viewBox="0 0 300 20" preserveAspectRatio="none" className="absolute -bottom-4 left-0 h-4 w-full" aria-hidden>
                <path d="M4 14 C 80 2, 200 2, 296 12" fill="none" stroke="#ff7a6b" strokeWidth="5" strokeLinecap="round" className="draw-line" />
              </svg>
            .</span>
          </motion.h1>
          <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.16 }} className="mt-8 max-w-xl text-lg text-ink-600">{t.hero.sub}</motion.p>
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.24 }} className="mt-9 flex flex-wrap gap-3">
            <Link href="/login" className="btn-primary group h-12 px-6 text-base">{t.hero.cta} <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1 rtl:rotate-180 rtl:group-hover:-translate-x-1" /></Link>
            <a href="#pricing" className="btn-outline h-12 px-6 text-base">{t.hero.cta2}</a>
          </motion.div>
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.4 }} className="mt-10 flex flex-wrap gap-x-6 gap-y-2 text-sm text-ink-500">
            {t.hero.ticks.map((x) => <span key={x} className="flex items-center gap-2"><Check className="h-4 w-4 text-brand-600" />{x}</span>)}
          </motion.div>
        </div>
        <motion.div style={{ y: wide ? y1 : 0 }} className="mt-4 lg:mt-0"><HeroLoop lang={lang} /></motion.div>
      </section>

      {/* Made for Algeria */}
      <section id="algerie" className="relative z-10 mx-auto max-w-7xl scroll-mt-24 px-6 pb-16">
        <motion.div {...reveal} className="glass-strong p-6 md:p-8">
          <p className="text-center text-sm font-bold uppercase tracking-wider text-brand-700">{t.dz.title}</p>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {t.dz.items.map(([a, b], i) => {
              const I = DZ_ICONS[i];
              return (
                <div key={a} className="flex items-start gap-3 rounded-2xl bg-white/70 p-4">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-500/10 text-brand-700"><I className="h-5 w-5" /></span>
                  <div><p className="font-bold text-ink-950">{a}</p><p className="text-sm text-ink-500">{b}</p></div>
                </div>
              );
            })}
          </div>
        </motion.div>
      </section>

      {/* Features */}
      <section id="features" className="relative z-10 mx-auto max-w-7xl scroll-mt-24 px-6 py-16">
        <Heading chip={t.features.chip} title={t.features.title} />
        <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {t.features.items.map(([title, d, isNew], i) => {
            const I = FEATURE_ICONS[i];
            return (
              <motion.div key={title} {...reveal} transition={{ ...reveal.transition, delay: (i % 4) * 0.05 }} whileHover={{ y: -6 }} className="glass group relative p-6 transition-shadow hover:shadow-lift">
                {isNew ? <span className="chip absolute end-4 top-4 bg-coral-500 text-white">{t.features.new}</span> : null}
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-700 text-white shadow-md transition group-hover:from-coral-400 group-hover:to-coral-600"><I className="h-6 w-6" /></span>
                <h3 className="mt-5 font-bold text-ink-950">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">{d}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* What patients see */}
      <section id="patients" className="relative z-10 mx-auto max-w-7xl scroll-mt-24 px-6 py-16">
        <Heading chip={t.patients.chip} title={t.patients.title} sub={t.patients.sub} icon={Smartphone} />
        <div className="mt-14 grid gap-10 md:grid-cols-3">
          {t.patients.phones.map(([title, d], i) => (
            <motion.div key={title} {...reveal} transition={{ ...reveal.transition, delay: i * 0.1 }} className="flex flex-col items-center text-center">
              <Phone3D>{i === 0 ? <BookingScreen t={t} /> : i === 1 ? <WaScreen lang={lang} tab={0} compact /> : <PortalScreen t={t} />}</Phone3D>
              <h3 className="mt-6 text-lg font-bold text-ink-950">{title}</h3>
              <p className="mt-1 max-w-xs text-sm text-ink-600">{d}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* WhatsApp demo */}
      <WaSection lang={lang} />

      {/* Roles */}
      <RolesSection lang={lang} />

      {/* A day */}
      <section className="relative z-10 mx-auto max-w-6xl px-6 py-16">
        <Heading chip={t.day.chip} title={t.day.title} icon={Clock} />
        <div className="relative mt-14">
          <div className="absolute inset-y-0 start-[2.15rem] w-0.5 bg-gradient-to-b from-brand-300 via-mint-300 to-coral-300 md:start-1/2" aria-hidden />
          <ol className="space-y-8">
            {t.day.steps.map(([h, title, d], i) => (
              <motion.li key={h} {...reveal} className={cn("relative grid items-center gap-4 md:grid-cols-2", i % 2 && "md:[&>div:first-child]:order-2")}>
                <div className={cn("ps-20 md:ps-0", i % 2 ? "md:ps-14" : "md:pe-14 md:text-end")}>
                  <div className="glass inline-block p-5 text-start">
                    <p className="font-bold text-ink-950">{title}</p>
                    <p className="mt-1 text-sm text-ink-600">{d}</p>
                  </div>
                </div>
                <span className="absolute start-0 top-1/2 grid h-[4.3rem] w-[4.3rem] -translate-y-1/2 place-items-center rounded-2xl bg-white text-base font-extrabold text-brand-700 shadow-glass md:start-1/2 md:-translate-x-1/2 rtl:md:translate-x-1/2" dir="ltr">{h}</span>
                <div className="hidden md:block" />
              </motion.li>
            ))}
          </ol>
        </div>
      </section>

      {/* Calculator */}
      <CalcSection lang={lang} />

      {/* Comparison */}
      <section className="relative z-10 mx-auto max-w-5xl px-6 py-16">
        <Heading chip={t.compare.chip} title={t.compare.title} icon={BarChart3} />
        <motion.div {...reveal} className="glass-strong mt-12 overflow-x-auto p-2">
          <table className="w-full min-w-[560px] text-sm">
            <thead><tr>{t.compare.cols.map((c, i) => (
              <th key={i} className={cn("px-4 py-4 text-start font-bold", i === 3 ? "rounded-t-2xl bg-brand-600 text-white" : "text-ink-500")}>{c}</th>
            ))}</tr></thead>
            <tbody>
              {t.compare.rows.map((r, ri) => (
                <tr key={ri} className="border-t border-ink-100">
                  {r.map((c, i) => (
                    <td key={i} className={cn("px-4 py-3", i === 0 && "font-semibold text-ink-900", i > 0 && i < 3 && "text-ink-500", i === 3 && "bg-brand-50 font-bold text-brand-800", i === 3 && ri === t.compare.rows.length - 1 && "rounded-b-2xl")}>
                      {i === 3 ? <span className="inline-flex items-center gap-1.5"><Check className="h-4 w-4" />{c}</span> : c}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </motion.div>
      </section>

      {/* Hygiene & security */}
      <section id="security" className="relative z-10 mx-auto max-w-7xl px-6 py-16">
        <motion.div {...reveal} className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-800 via-brand-900 to-ink-950 p-8 text-white md:p-14">
          <div className="absolute -end-20 -top-20 h-80 w-80 animate-blob rounded-full bg-mint-400/20 blur-3xl" />
          <div className="relative grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
            <div>
              <p className="chip bg-white/10 text-mint-200"><ShieldPlus className="h-3.5 w-3.5" /> {t.hygiene.chip}</p>
              <h2 className="mt-4 text-3xl font-extrabold tracking-tight md:text-4xl">{t.hygiene.title}</h2>
              <p className="mt-4 text-brand-100">{t.hygiene.sub}</p>
              <QrPouch />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {t.hygiene.items.map(([a, b], i) => {
                const I = HYG_ICONS[i];
                return (
                  <div key={a} className="glass-dark p-5">
                    <I className="h-6 w-6 text-mint-300" />
                    <p className="mt-3 font-bold">{a}</p>
                    <p className="mt-1 text-sm text-brand-100/80">{b}</p>
                  </div>
                );
              })}
            </div>
          </div>
        </motion.div>
      </section>

      {/* Switching */}
      <section className="relative z-10 mx-auto max-w-6xl px-6 py-16">
        <Heading chip={t.switch.chip} title={t.switch.title} icon={Rocket} />
        <div className="mt-12 grid gap-5 md:grid-cols-3">
          {t.switch.steps.map(([a, b], i) => {
            const I = STEP_ICONS[i];
            return (
              <motion.div key={a} {...reveal} transition={{ ...reveal.transition, delay: i * 0.1 }} className="glass relative p-6">
                <span className="absolute end-5 top-4 text-5xl font-extrabold text-brand-100">{i + 1}</span>
                <span className="grid h-12 w-12 place-items-center rounded-2xl bg-coral-500/10 text-coral-600"><I className="h-6 w-6" /></span>
                <h3 className="mt-5 font-bold text-ink-950">{a}</h3>
                <p className="mt-2 text-sm text-ink-600">{b}</p>
              </motion.div>
            );
          })}
        </div>
      </section>

      {/* Pricing */}
      <PricingSection lang={lang} />

      {/* Pilot */}
      <section className="relative z-10 mx-auto max-w-6xl px-6 py-16">
        <motion.div {...reveal} className="glass-strong grid items-center gap-8 p-8 md:grid-cols-[1.2fr_1fr] md:p-12">
          <div>
            <Chip tone="coral"><Rocket className="h-3.5 w-3.5" /> {t.pilot.chip}</Chip>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-ink-950">{t.pilot.title}</h2>
            <p className="mt-4 text-ink-600">{t.pilot.sub}</p>
          </div>
          <div>
            <ul className="space-y-3">
              {t.pilot.points.map((p) => <li key={p} className="flex items-center gap-3 rounded-xl bg-white/80 p-3 font-semibold text-ink-800"><Check className="h-5 w-5 text-brand-600" />{p}</li>)}
            </ul>
            <a href={SALES_WA ? `https://wa.me/${SALES_WA}?text=${encodeURIComponent(t.pilot.cta)}` : "/signup"} target={SALES_WA ? "_blank" : undefined} rel="noreferrer" className="btn-primary mt-5 w-full">{t.pilot.cta}</a>
          </div>
        </motion.div>
      </section>

      {/* FAQ */}
      <section id="faq" className="relative z-10 mx-auto max-w-3xl scroll-mt-24 px-6 py-16">
        <motion.h2 {...reveal} className="text-center text-3xl font-extrabold tracking-tight text-ink-950 md:text-4xl">{t.faq.title}</motion.h2>
        <div className="mt-10 space-y-3">
          {t.faq.items.map(([q, a]) => (
            <details key={q} className="glass group p-5 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold text-ink-950">
                {q}<ChevronDown className="h-5 w-5 shrink-0 text-brand-600 transition group-open:rotate-180" />
              </summary>
              <p className="mt-3 text-ink-600">{a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Final CTA */}
      <section className="relative z-10 mx-auto max-w-6xl px-6 pb-20 pt-8">
        <motion.div {...reveal} className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 p-10 text-center text-white md:p-16">
          <div className="absolute -start-16 -top-16 h-72 w-72 animate-blob rounded-full bg-coral-400/30 blur-3xl" />
          <div className="relative">
            <ToothMark className="mx-auto h-14 w-14 animate-floaty" />
            <h2 className="mt-6 text-3xl font-extrabold tracking-tight md:text-5xl">{t.final.title}</h2>
            <p className="mx-auto mt-4 max-w-xl text-brand-50">{t.final.sub}</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link href="/login" className="btn h-12 bg-white px-6 text-base text-brand-800 hover:bg-mint-50">{t.final.cta}</Link>
              <Link href="/signup" className="btn h-12 border border-white/50 px-6 text-base text-white hover:bg-white/10">{t.final.cta2}</Link>
              {SALES_WA && <a href={`https://wa.me/${SALES_WA}`} target="_blank" rel="noreferrer" className="btn h-12 bg-[#25D366] px-6 text-base text-white hover:brightness-95"><MessageCircle className="h-5 w-5" />{t.final.wa}</a>}
            </div>
          </div>
        </motion.div>
      </section>

      <footer className="relative z-10 border-t border-white/60 bg-white/50 backdrop-blur">
        <div className="mx-auto grid max-w-7xl gap-8 px-6 py-10 text-sm text-ink-500 md:grid-cols-[1.5fr_1fr_1fr]">
          <div><Logo /><p className="mt-3">{t.footer.tagline}</p><p className="mt-1">© {new Date().getFullYear()} Sinna</p></div>
          <div>
            <p className="font-bold text-ink-900">{t.footer.product}</p>
            <ul className="mt-3 space-y-2">
              <li><a href="#features" className="hover:text-brand-700">{t.nav.features}</a></li>
              <li><a href="#pricing" className="hover:text-brand-700">{t.nav.pricing}</a></li>
              <li><Link href="/login" className="hover:text-brand-700">{t.footer.login}</Link></li>
              <li><Link href="/signup" className="hover:text-brand-700">{t.footer.signup}</Link></li>
            </ul>
          </div>
          <div>
            <p className="font-bold text-ink-900">{t.footer.legal}</p>
            <ul className="mt-3 space-y-2">
              <li><Link href="/legal/mentions" className="hover:text-brand-700">{t.footer.notice}</Link></li>
              <li><Link href="/legal/terms" className="hover:text-brand-700">{t.footer.terms}</Link></li>
              <li><Link href="/legal/privacy" className="hover:text-brand-700">{t.footer.privacy}</Link></li>
            </ul>
          </div>
        </div>
      </footer>

      {SALES_WA && (
        <motion.a initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 1.2, type: "spring" }} href={`https://wa.me/${SALES_WA}`} target="_blank" rel="noreferrer"
          aria-label={t.final.wa} className="fixed bottom-5 end-5 z-50 grid h-14 w-14 place-items-center rounded-full bg-[#25D366] text-white shadow-lift hover:scale-105">
          <MessageCircle className="h-7 w-7" />
        </motion.a>
      )}
    </div>
  );
}

/* ---------- Hero: looping product tour ---------- */
function HeroLoop({ lang }: { lang: Lang }) {
  const t = COPY[lang];
  const [i, setI] = useState(0);
  useEffect(() => { const id = setInterval(() => setI((x) => (x + 1) % 3), 3800); return () => clearInterval(id); }, []);
  return (
    <div className="relative pb-16 md:h-[500px] md:pb-0">
      <div className="absolute start-10 top-10 h-72 w-72 animate-blob rounded-full bg-mint-300/50 blur-3xl" />
      <div className="absolute bottom-0 end-0 h-72 w-72 animate-blob rounded-full bg-coral-300/40 blur-3xl [animation-delay:-7s]" />
      <div className="glass-strong relative mx-auto max-w-[460px] overflow-hidden p-5">
        <div className="flex items-center gap-2">
          {[0, 1, 2].map((k) => (
            <button key={k} onClick={() => setI(k)} className={cn("chip transition", i === k ? "bg-brand-600 text-white" : "bg-white/70 text-ink-500")}>{t.hero.panels[k]}</button>
          ))}
        </div>
        <div className="relative mt-4 h-[340px]" dir="ltr">
          <AnimatePresence mode="wait">
            <motion.div key={i} initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -30 }} transition={{ duration: 0.4 }} className="absolute inset-0">
              {i === 0 && <HeroAgenda />}
              {i === 1 && <HeroChart />}
              {i === 2 && <HeroPay />}
            </motion.div>
          </AnimatePresence>
        </div>
        <div className="mt-2 h-1 overflow-hidden rounded-full bg-ink-100"><motion.div key={i} initial={{ width: 0 }} animate={{ width: "100%" }} transition={{ duration: 3.8, ease: "linear" }} className="h-full bg-brand-500" /></div>
      </div>
      <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.55 }} className="absolute -bottom-2 start-0 animate-floaty md:start-4">
        <div className="glass-strong flex items-center gap-3 px-4 py-3" dir="ltr">
          <ToothMark className="h-10 w-10" />
          <div><p className="text-xs text-ink-500">Encaissé ce mois</p><p className="text-lg font-extrabold text-brand-700">684 000 DA</p></div>
        </div>
      </motion.div>
    </div>
  );
}
function HeroAgenda() {
  const rows = [["09:00", "BENALI Amina", "Détartrage", "#0a8379", "Terminé", 8], ["09:30", "HADDAD Yacine", "Endodontie", "#e53a22", "Au fauteuil", 12], ["10:30", "MEZIANE Sarah", "Couronne", "#0a8379", "Confirmé", 9], ["11:15", "KACI Walid", "Consultation", "#d97706", "À confirmer", 52]] as const;
  return (
    <div className="space-y-2.5">
      {rows.map(([h, n, a, c, st, risk], k) => (
        <motion.div key={h} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: k * 0.1 }} className="flex items-center gap-3 rounded-xl bg-white/90 p-3">
          <span className="w-11 text-sm font-bold">{h}</span><span className="h-9 w-1 rounded-full" style={{ background: c }} />
          <span className="flex-1"><span className="block text-sm font-semibold">{n}</span><span className="text-xs text-ink-500">{a}</span></span>
          <span className={cn("h-2.5 w-2.5 rounded-full", risk >= 45 ? "bg-coral-500" : risk >= 25 ? "bg-amber-400" : "bg-brand-400")} title={`Risque ${risk}`} />
          <span className="chip bg-brand-50 text-brand-700">{st}</span>
        </motion.div>
      ))}
    </div>
  );
}
function HeroChart() {
  const red = [2, 6, 11], green = [4, 13], amber = [9];
  return (
    <div>
      <div className="flex items-center justify-between rounded-xl bg-white/90 p-3">
        <div><p className="font-semibold">MEZIANE Sarah</p><p className="text-xs text-ink-500">Dossier 1042 · 34 ans</p></div>
        <span className="chip bg-coral-100 text-coral-700">Allergie pénicilline</span>
      </div>
      <div className="mt-3 grid grid-cols-8 gap-1.5 rounded-xl bg-white/90 p-3">
        {Array.from({ length: 16 }).map((_, k) => (
          <motion.div key={k} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: k * 0.03, type: "spring" }}
            className="aspect-square rounded-md border border-ink-200" style={{ background: red.includes(k) ? "#f8553f" : green.includes(k) ? "#0a8379" : amber.includes(k) ? "#d97706" : "white" }} />
        ))}
      </div>
      <div className="mt-3 rounded-xl bg-white/90 p-3 text-sm">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Note IA · brouillon</p>
        <p className="mt-1 text-ink-700"><b>S</b> Douleur au froid sur 36. <b>O</b> Carie occluso-distale. <b>P</b> Composite, contrôle 6 mois.</p>
      </div>
    </div>
  );
}
function HeroPay() {
  return (
    <div className="space-y-3">
      <div className="rounded-xl bg-white/90 p-4">
        <p className="text-xs text-ink-500">Plan de traitement · 3 échéances</p>
        {[["15 nov.", "8 000 DA", true], ["15 déc.", "8 000 DA", true], ["15 janv.", "8 000 DA", false]].map(([d, a, ok]) => (
          <div key={d as string} className="mt-2 flex items-center justify-between text-sm"><span>{d}</span><span className="font-semibold">{a}</span>
            <span className={cn("chip", ok ? "bg-brand-100 text-brand-800" : "bg-amber-100 text-amber-800")}>{ok ? "Payée" : "À venir"}</span></div>
        ))}
      </div>
      <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ delay: 0.3 }} className="rounded-xl border-2 border-dashed border-brand-200 bg-white p-4">
        <div className="flex items-center justify-between"><p className="font-bold">Reçu n° 0418</p><p className="text-xs text-ink-500">Edahabia</p></div>
        <p className="mt-2 text-2xl font-extrabold text-brand-700">8 000 DA</p>
        <p className="text-xs text-ink-500">Huit mille dinars algériens</p>
      </motion.div>
      <div className="flex justify-between rounded-xl bg-coral-50 px-3 py-2 text-sm"><span className="text-ink-600">Solde restant</span><b className="text-coral-600">8 000 DA</b></div>
    </div>
  );
}

/* ---------- Phones ---------- */
function Phone3D({ children }: { children: React.ReactNode }) {
  return (
    <motion.div whileHover={{ y: -8, rotate: -1 }} className="relative h-[460px] w-[230px] rounded-[2.4rem] bg-ink-950 p-2.5 shadow-lift">
      <div className="absolute left-1/2 top-2.5 z-10 h-5 w-20 -translate-x-1/2 rounded-b-2xl bg-ink-950" />
      <div className="h-full overflow-hidden rounded-[1.9rem] bg-white text-start">{children}</div>
    </motion.div>
  );
}
function BookingScreen({ t }: { t: (typeof COPY)["fr"] }) {
  const b = t.patients.booking;
  return (
    <div className="flex h-full flex-col bg-gradient-to-b from-brand-50 to-white p-4 pt-8 text-xs">
      <Logo />
      <p className="mt-4 text-base font-bold text-ink-950">{b.title}</p>
      <p className="mt-2 rounded-lg bg-white p-2 font-semibold text-ink-700 shadow-sm">{b.motive}</p>
      <div className="mt-3 grid grid-cols-3 gap-1.5">{b.days.map((d, k) => <span key={d} className={cn("rounded-lg p-1.5 text-center font-semibold", k === 0 ? "bg-brand-600 text-white" : "bg-white text-ink-600 shadow-sm")}>{d}</span>)}</div>
      <div className="mt-3 grid grid-cols-2 gap-1.5" dir="ltr">{b.slots.map((s, k) => <span key={s} className={cn("rounded-lg border p-2 text-center font-bold", k === 1 ? "border-brand-500 bg-brand-50 text-brand-700" : "border-ink-100 text-ink-600")}>{s}</span>)}</div>
      <div className="mt-auto rounded-xl bg-brand-600 p-2.5 text-center font-bold text-white">{b.send}</div>
    </div>
  );
}
function PortalScreen({ t }: { t: (typeof COPY)["fr"] }) {
  const p = t.patients.portal;
  return (
    <div className="flex h-full flex-col gap-2.5 bg-mesh p-4 pt-8 text-xs">
      <p className="text-base font-bold text-ink-950">{p.hello}</p>
      <div className="rounded-xl bg-white p-3 shadow-sm"><p className="text-ink-500">{p.next}</p><p className="font-bold text-ink-900">{p.when}</p></div>
      <div className="rounded-xl bg-white p-3 shadow-sm">
        <p className="text-ink-500">{p.due}</p><p className="text-lg font-extrabold text-brand-700">{p.amount}</p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-ink-100"><div className="h-full w-2/3 rounded-full bg-brand-500" /></div>
        <div className="mt-1 flex justify-between text-[10px] text-ink-500"><span>{p.paid} 16 000</span><span>{p.left} 8 000</span></div>
      </div>
      <div className="mt-auto flex items-center justify-center gap-2 rounded-xl bg-[#f5b700] p-2.5 font-bold text-ink-950"><CreditCard className="h-4 w-4" />{p.pay}</div>
    </div>
  );
}

/* ---------- WhatsApp ---------- */
type Msg = { me: boolean; text: string; tag?: string };
const WA_SCRIPTS: Record<Lang, Msg[][]> = {
  fr: [
    [{ me: false, text: "Salam, 3andkom rendez-vous ghodwa ? Détartrage" }, { me: true, text: "Bonjour ! Demain, je peux vous proposer 10:00, 14:30 ou 16:00. Lequel vous convient ?" }, { me: false, text: "14h30 mlih" }, { me: true, text: "C'est noté : demain à 14:30 pour un détartrage. Le cabinet vous confirme très vite.", tag: "Demande créée" }],
    [{ me: false, text: "3andi wja3 kbir f darsa w khedi ntafakh" }, { me: true, text: "Je suis désolé pour la douleur. Je transmets tout de suite à l'équipe, qui vous rappelle en priorité.", tag: "Urgence → équipe" }, { me: false, text: "Saha, nstanna" }],
  ],
  ar: [
    [{ me: false, text: "سلام، عندكم موعد غدوة؟ نحب نقلع الجير" }, { me: true, text: "مرحباً! غداً يمكنني اقتراح 10:00 أو 14:30 أو 16:00. أي موعد يناسبك؟" }, { me: false, text: "14:30 مليح" }, { me: true, text: "تم التسجيل: غداً على 14:30 لإزالة الجير. ستؤكد لك العيادة قريباً.", tag: "تم إنشاء الطلب" }],
    [{ me: false, text: "عندي وجع كبير في ضرسة وخدي منتفخ" }, { me: true, text: "آسف على الألم. سأنقل رسالتك فوراً إلى الفريق، وسيتصلون بك في أقرب وقت.", tag: "حالة مستعجلة ← الفريق" }, { me: false, text: "صحة، نستنى" }],
  ],
};
function WaScreen({ lang, tab, compact }: { lang: Lang; tab: number; compact?: boolean }) {
  const t = COPY[lang].wa;
  const msgs = WA_SCRIPTS[lang][tab];
  const [n, setN] = useState(1);
  useEffect(() => {
    setN(1);
    const id = setInterval(() => setN((x) => (x >= msgs.length + 2 ? 1 : x + 1)), 1600);
    return () => clearInterval(id);
  }, [tab, msgs.length]);
  const shown = msgs.slice(0, Math.min(n, msgs.length));
  const typing = n < msgs.length && msgs[n]?.me;
  return (
    <div className={cn("flex h-full flex-col bg-[#efe7dd]", compact ? "text-[11px]" : "text-sm")}>
      <div className={cn("flex items-center gap-2 bg-[#075e54] text-white", compact ? "px-3 pb-2 pt-8" : "px-4 py-3")}>
        <span className="grid h-8 w-8 place-items-center rounded-full bg-white/20"><ToothMark className="h-5 w-5" /></span>
        <div><p className="font-bold leading-tight">{t.header}</p><p className="text-[10px] text-white/70">{t.online}</p></div>
        {!compact && <Phone className="ms-auto h-4 w-4 opacity-70" />}
      </div>
      <div className="flex-1 space-y-2 overflow-hidden p-3">
        <AnimatePresence initial={false}>
          {shown.map((m, k) => (
            <motion.div key={`${tab}-${k}`} initial={{ opacity: 0, y: 8, scale: 0.96 }} animate={{ opacity: 1, y: 0, scale: 1 }} className={cn("flex", m.me ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[85%] rounded-xl px-3 py-2 shadow-sm", m.me ? "bg-[#dcf8c6]" : "bg-white")}>
                <p className="text-ink-900">{m.text}</p>
                {m.tag && <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-brand-600/10 px-2 py-0.5 text-[10px] font-bold text-brand-800"><Bot className="h-3 w-3" />{m.tag}</p>}
                {m.me && <CheckCheck className="ms-auto mt-0.5 h-3 w-3 text-sky-500" />}
              </div>
            </motion.div>
          ))}
          {typing && <motion.div key="typing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="flex justify-end"><span className="rounded-xl bg-[#dcf8c6] px-3 py-2 text-ink-500">•••</span></motion.div>}
        </AnimatePresence>
      </div>
      <div className="flex items-center gap-2 bg-white/70 p-2"><span className="flex-1 rounded-full bg-white px-3 py-1.5 text-ink-400">…</span><span className="grid h-7 w-7 place-items-center rounded-full bg-[#075e54] text-white"><Send className="h-3.5 w-3.5 rtl:rotate-180" /></span></div>
    </div>
  );
}
function WaSection({ lang }: { lang: Lang }) {
  const t = COPY[lang].wa;
  const [tab, setTab] = useState(0);
  return (
    <section className="relative z-10 mx-auto max-w-7xl px-6 py-16">
      <div className="grid items-center gap-12 lg:grid-cols-2">
        <motion.div {...reveal}>
          <p className="chip bg-[#25D366]/15 text-[#0b7a3b]"><MessageCircle className="h-3.5 w-3.5" /> {t.chip}</p>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-ink-950 md:text-4xl">{t.title}</h2>
          <p className="mt-4 text-lg text-ink-600">{t.sub}</p>
          <ul className="mt-6 grid gap-3 sm:grid-cols-2">
            {t.points.map((p) => <li key={p} className="flex items-start gap-2 text-sm font-semibold text-ink-800"><Check className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />{p}</li>)}
          </ul>
        </motion.div>
        <motion.div {...reveal} className="mx-auto w-full max-w-md">
          <div className="mb-3 flex justify-center gap-2">
            {t.tabs.map((l, k) => <button key={l} onClick={() => setTab(k)} className={cn("chip px-4 py-1.5 transition", tab === k ? (k ? "bg-coral-500 text-white" : "bg-brand-600 text-white") : "bg-white/70 text-ink-600")}>{l}</button>)}
          </div>
          <div className="h-[440px] overflow-hidden rounded-3xl shadow-lift"><WaScreen lang={lang} tab={tab} /></div>
        </motion.div>
      </div>
    </section>
  );
}

/* ---------- Roles ---------- */
function RolesSection({ lang }: { lang: Lang }) {
  const t = COPY[lang].roles;
  const [r, setR] = useState(0);
  const [title, points] = t.items[r];
  return (
    <section className="relative z-10 mx-auto max-w-7xl px-6 py-16">
      <Heading chip={t.chip} title={t.title} icon={UserCog} />
      <div className="mt-10 flex flex-wrap justify-center gap-2">
        {t.tabs.map((l, k) => <button key={l} onClick={() => setR(k)} className={cn("rounded-xl px-5 py-2.5 text-sm font-bold transition", r === k ? "bg-white text-brand-800 shadow-glass" : "text-ink-500 hover:text-ink-800")}>{l}</button>)}
      </div>
      <AnimatePresence mode="wait">
        <motion.div key={r} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -14 }} transition={{ duration: 0.35 }}
          className="glass-strong mt-8 grid items-center gap-8 p-8 md:grid-cols-2 md:p-10">
          <div>
            <h3 className="text-2xl font-extrabold text-ink-950">{title}</h3>
            <ul className="mt-5 space-y-3">{points.map((p) => <li key={p} className="flex items-start gap-3 text-ink-700"><span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-100 text-brand-700"><Check className="h-4 w-4" /></span>{p}</li>)}</ul>
          </div>
          <div dir="ltr"><RoleMock r={r} /></div>
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
function RoleMock({ r }: { r: number }) {
  if (r === 0) return (
    <div className="rounded-2xl bg-white p-5 shadow-glass">
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Parodontologie · 6 sites</p>
      <div className="mt-3 grid grid-cols-8 gap-1">{Array.from({ length: 16 }).map((_, k) => {
        const d = [3, 2, 4, 5, 3, 2, 6, 3, 2, 3, 4, 2, 5, 3, 2, 3][k];
        return <div key={k} className="flex h-16 flex-col justify-end rounded-md bg-ink-50 p-0.5"><div className={cn("rounded-sm", d >= 5 ? "bg-coral-500" : d >= 4 ? "bg-amber-400" : "bg-brand-400")} style={{ height: `${d * 15}%` }} /></div>;
      })}</div>
      <p className="mt-3 text-sm text-ink-600">3 sites ≥ 5 mm · saignement 18 %</p>
    </div>
  );
  if (r === 1) return (
    <div className="grid grid-cols-3 gap-2 text-xs">
      {[["En salle", ["KACI W. · 12 min", "SAADI N. · 4 min"]], ["Au fauteuil", ["HADDAD Y."]], ["Terminé", ["BENALI A.", "OUALI M."]]].map(([h, items]) => (
        <div key={h as string} className="rounded-2xl bg-white p-3 shadow-glass"><p className="font-bold text-ink-900">{h}</p>
          {(items as string[]).map((x) => <p key={x} className="mt-2 rounded-lg bg-brand-50 p-2 font-semibold text-brand-800">{x}</p>)}</div>
      ))}
    </div>
  );
  if (r === 2) return (
    <div className="rounded-2xl bg-white p-5 shadow-glass">
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Encaissé · 6 mois</p>
      <div className="mt-4 flex h-36 items-end gap-3">{[52, 61, 58, 70, 66, 82].map((v, k) => (
        <motion.div key={k} initial={{ height: 0 }} animate={{ height: `${v}%` }} transition={{ delay: k * 0.06 }} className={cn("flex-1 rounded-t-lg", k === 5 ? "bg-coral-500" : "bg-brand-400")} />
      ))}</div>
      <div className="mt-3 flex justify-between text-sm"><span className="text-ink-500">Ce mois</span><b className="text-brand-700">684 000 DA</b></div>
    </div>
  );
  return (
    <div className="rounded-2xl bg-white p-5 text-sm shadow-glass">
      <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Relevé convention · novembre</p>
      {[["Sonatrach", "184 600 DA", "En attente"], ["Mutuelle Éducation", "42 300 DA", "Encaissé"], ["CNAS", "18 900 DA", "En attente"]].map(([n, a, s]) => (
        <div key={n} className="mt-3 flex items-center justify-between border-b border-ink-100 pb-2"><span className="font-semibold">{n}</span><span className="tabular-nums">{a}</span>
          <span className={cn("chip", s === "Encaissé" ? "bg-brand-100 text-brand-800" : "bg-amber-100 text-amber-800")}>{s}</span></div>
      ))}
    </div>
  );
}

/* ---------- Calculator ---------- */
function CalcSection({ lang }: { lang: Lang }) {
  const t = COPY[lang].calc;
  const [n, setN] = useState(6);
  const [price, setPrice] = useState(3500);
  const [rate, setRate] = useState(30);
  const lost = useMemo(() => n * price * 4.33, [n, price]);
  const rec = lost * (rate / 100);
  const Stepper = ({ v, set, step, min, max }: { v: number; set: (x: number) => void; step: number; min: number; max: number }) => (
    <div className="flex items-center gap-2" dir="ltr">
      <button aria-label="−" onClick={() => set(Math.max(min, v - step))} className="grid h-10 w-10 place-items-center rounded-xl bg-white shadow-sm hover:bg-brand-50"><Minus className="h-4 w-4" /></button>
      <input type="number" value={v} min={min} max={max} step={step} onChange={(e) => set(Math.min(max, Math.max(min, Number(e.target.value) || 0)))} className="input h-10 w-28 text-center font-bold" />
      <button aria-label="+" onClick={() => set(Math.min(max, v + step))} className="grid h-10 w-10 place-items-center rounded-xl bg-white shadow-sm hover:bg-brand-50"><Plus className="h-4 w-4" /></button>
    </div>
  );
  return (
    <section className="relative z-10 mx-auto max-w-6xl px-6 py-16">
      <Heading chip={t.chip} title={t.title} sub={t.sub} icon={Calculator} />
      <motion.div {...reveal} className="glass-strong mt-12 grid gap-8 p-8 md:grid-cols-2 md:p-10">
        <div className="space-y-6">
          <div><p className="label">{t.noShows}</p><Stepper v={n} set={setN} step={1} min={0} max={100} /></div>
          <div><p className="label">{t.price}</p><Stepper v={price} set={setPrice} step={500} min={0} max={200000} /></div>
          <div>
            <p className="label">{t.rate} : <b className="text-brand-700">{rate} %</b></p>
            <input type="range" min={0} max={80} step={5} value={rate} onChange={(e) => setRate(Number(e.target.value))} className="w-full accent-brand-600" aria-label={t.rate} />
          </div>
        </div>
        <div className="grid gap-4">
          <div className="rounded-2xl bg-coral-50 p-6"><p className="text-sm font-semibold text-coral-700">{t.lost}</p><p className="mt-1 text-4xl font-extrabold tabular-nums text-coral-600" dir="ltr">{fmt(lost)} DA</p></div>
          <div className="rounded-2xl bg-brand-600 p-6 text-white"><p className="text-sm font-semibold text-mint-200">{t.recovered}</p><p className="mt-1 text-4xl font-extrabold tabular-nums" dir="ltr">{fmt(rec)} DA</p>
            <p className="mt-2 text-sm text-brand-100">{t.year} <b dir="ltr">{fmt(rec * 12)} DA</b></p></div>
          <p className="text-xs text-ink-400">{t.note}</p>
        </div>
      </motion.div>
    </section>
  );
}

/* ---------- Pricing ---------- */
function PricingSection({ lang }: { lang: Lang }) {
  const t = COPY[lang].pricing;
  const [yearly, setYearly] = useState(false);
  const keys = ["solo", "cabinet", "centre"] as const;
  return (
    <section id="pricing" className="relative z-10 mx-auto max-w-6xl scroll-mt-24 px-6 py-16">
      <motion.h2 {...reveal} className="text-center text-3xl font-extrabold tracking-tight text-ink-950 md:text-4xl">{t.title}</motion.h2>
      <motion.p {...reveal} className="mt-3 text-center text-ink-600">{t.sub}</motion.p>
      <div className="mt-8 flex justify-center">
        <div className="glass inline-flex items-center gap-1 p-1">
          {[false, true].map((y) => (
            <button key={String(y)} onClick={() => setYearly(y)} className={cn("rounded-xl px-5 py-2 text-sm font-bold transition", yearly === y ? "bg-brand-600 text-white shadow" : "text-ink-600")}>
              {y ? t.yearly : t.monthly}{y && <span className={cn("ms-2 rounded-full px-2 py-0.5 text-[11px]", yearly ? "bg-white/20" : "bg-coral-100 text-coral-700")}>{t.save}</span>}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-12 grid gap-6 md:grid-cols-3">
        {keys.map((k, i) => {
          const p = PLANS[k], c = t.plans[k], hot = k === "cabinet";
          return (
            <motion.div key={k} {...reveal} transition={{ ...reveal.transition, delay: i * 0.08 }} whileHover={{ y: -8 }}
              className={hot ? "relative rounded-3xl bg-gradient-to-b from-brand-600 to-brand-800 p-8 text-white shadow-lift" : "glass-strong p-8"}>
              {hot && <span className="chip absolute -top-3 start-8 bg-coral-500 text-white shadow">{t.hot}</span>}
              <p className={hot ? "font-semibold text-mint-200" : "font-semibold text-brand-700"}>{p.name}</p>
              <p className="mt-3 text-4xl font-extrabold" dir="ltr">{fmt(yearly ? p.yearly : p.monthly)} <span className="text-base font-semibold opacity-70">{yearly ? t.perYear : t.perMonth}</span></p>
              <p className={cn("mt-1 text-sm", hot ? "text-brand-100" : "text-ink-500")}>{c.seats}</p>
              <ul className="mt-6 space-y-3 text-sm">
                {c.features.map((f) => <li key={f} className="flex gap-2"><Check className={hot ? "h-5 w-5 shrink-0 text-mint-300" : "h-5 w-5 shrink-0 text-brand-600"} />{f}</li>)}
              </ul>
              <Link href="/signup" className={hot ? "btn mt-8 w-full bg-white text-brand-800 hover:bg-mint-50" : "btn-primary mt-8 w-full"}>{t.cta}</Link>
            </motion.div>
          );
        })}
      </div>
      <p className="mt-6 text-center text-xs text-ink-400">{t.foot}</p>
    </section>
  );
}

/* ---------- Sterilisation pouch ---------- */
function QrPouch() {
  return (
    <motion.div initial={{ rotate: -4 }} whileInView={{ rotate: -2 }} className="mt-8 inline-flex items-center gap-4 rounded-2xl bg-white p-4 text-ink-900 shadow-lift" dir="ltr">
      <svg viewBox="0 0 21 21" className="h-20 w-20" aria-hidden>
        {Array.from({ length: 21 * 21 }).map((_, k) => {
          const x = k % 21, y = Math.floor(k / 21);
          const finder = (fx: number, fy: number) => x >= fx && x < fx + 7 && y >= fy && y < fy + 7 && (x === fx || x === fx + 6 || y === fy || y === fy + 6 || (x >= fx + 2 && x <= fx + 4 && y >= fy + 2 && y <= fy + 4));
          const inFinder = (fx: number, fy: number) => x >= fx && x < fx + 8 && y >= fy && y < fy + 8;
          const on = finder(0, 0) || finder(14, 0) || finder(0, 14) || (!inFinder(0, 0) && !inFinder(13, 0) && !inFinder(0, 13) && ((x * 7 + y * 13 + x * y) % 5 < 2));
          return on ? <rect key={k} x={x} y={y} width="1" height="1" fill="#10544f" /> : null;
        })}
      </svg>
      <div className="text-sm"><p className="font-mono text-lg font-bold">C0042-07</p><p className="text-ink-500">Kit soins · 134 °C</p><p className="mt-1 inline-flex items-center gap-1 rounded-full bg-brand-100 px-2 py-0.5 text-xs font-bold text-brand-800"><Check className="h-3 w-3" />Prêt · 06/03/2027</p></div>
    </motion.div>
  );
}
