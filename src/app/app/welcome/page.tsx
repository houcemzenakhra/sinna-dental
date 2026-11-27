import Link from "next/link";
import { and, count, eq } from "drizzle-orm";
import { Building2, Users, Tags, UserPlus, CalendarPlus, ShieldCheck, FileSpreadsheet, Check, ArrowRight } from "lucide-react";
import { requirePage } from "@/lib/auth/session";
import { db, schema as s } from "@/lib/db";
import { FadeIn, Stagger, StaggerItem } from "@/components/ui";
import { cn } from "@/lib/utils";
import { finishOnboarding } from "./actions";

export const metadata = { title: "Bienvenue" };

export default async function Welcome() {
  const u = await requirePage("settings.manage");
  const [[c], [team], [pat], [appt]] = await Promise.all([
    db.select().from(s.clinics).where(eq(s.clinics.id, u.clinicId)),
    db.select({ n: count() }).from(s.users).where(eq(s.users.clinicId, u.clinicId)),
    db.select({ n: count() }).from(s.patients).where(and(eq(s.patients.clinicId, u.clinicId), eq(s.patients.archived, false))),
    db.select({ n: count() }).from(s.appointments).where(eq(s.appointments.clinicId, u.clinicId)),
  ]);
  const steps = [
    { done: !!(c.address && c.phone), icon: Building2, title: "Compléter la fiche du cabinet", text: "Adresse, téléphone et NIF apparaissent sur les reçus, devis et ordonnances.", href: "/app/settings?tab=clinic" },
    { done: team.n > 1, icon: Users, title: "Inviter votre équipe", text: "Créez un compte par personne : dentiste associé, assistante, comptable. Chacun ne voit que ce que son rôle permet.", href: "/app/settings?tab=users" },
    { done: false, icon: Tags, title: "Vérifier vos tarifs", text: "22 actes courants sont déjà renseignés en DA. Ajustez-les à vos prix.", href: "/app/settings?tab=acts", optional: true },
    { done: pat.n > 0, icon: FileSpreadsheet, title: "Importer vos patients", text: "Depuis Excel ou CSV, en quelques clics. Ou créez-les au fil des visites.", href: "/app/patients/import" },
    { done: appt.n > 0, icon: CalendarPlus, title: "Planifier un premier rendez-vous", text: "Glissez-le dans l'agenda : les rappels SMS partiront la veille.", href: "/app/agenda" },
    { done: u.totpEnabled, icon: ShieldCheck, title: "Activer la double authentification", text: "Protège l'accès titulaire avec un code sur votre téléphone.", href: "/app/account" },
  ];
  const done = steps.filter((x) => x.done).length;
  const pct = Math.round((done / steps.length) * 100);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <FadeIn className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-700 to-brand-900 p-8 text-white shadow-lift">
        <div className="absolute -right-10 -top-16 h-64 w-64 animate-blob rounded-full bg-mint-400/30 blur-3xl" />
        <p className="relative text-sm font-medium text-mint-200">{u.clinicName}</p>
        <h1 className="relative mt-1 text-3xl font-extrabold">Bienvenue sur Sinna 🦷</h1>
        <p className="relative mt-2 text-brand-100">Six étapes pour un cabinet prêt à recevoir. Vous pouvez les faire dans l&apos;ordre que vous voulez.</p>
        <div className="relative mt-6 h-2 overflow-hidden rounded-full bg-white/20">
          <div className="h-full rounded-full bg-gradient-to-r from-mint-300 to-coral-300 transition-all" style={{ width: `${pct}%` }} />
        </div>
        <p className="relative mt-2 text-xs text-brand-100">{done} / {steps.length} terminées</p>
      </FadeIn>
      <Stagger className="space-y-3">
        {steps.map((x) => (
          <StaggerItem key={x.title}>
            <Link href={x.href} className={cn("card group flex items-center gap-4 p-5 transition hover:-translate-y-0.5 hover:shadow-lift", x.done && "opacity-70")}>
              <span className={cn("grid h-11 w-11 shrink-0 place-items-center rounded-2xl", x.done ? "bg-brand-600 text-white" : "bg-brand-50 text-brand-700")}>
                {x.done ? <Check className="h-5 w-5" /> : <x.icon className="h-5 w-5" />}
              </span>
              <div className="min-w-0 flex-1">
                <p className={cn("font-bold text-ink-900", x.done && "line-through decoration-brand-400")}>{x.title} {x.optional && <span className="chip ml-1 bg-ink-100 text-ink-500">conseillé</span>}</p>
                <p className="text-sm text-ink-500">{x.text}</p>
              </div>
              <ArrowRight className="h-4 w-4 text-ink-300 transition group-hover:translate-x-1 group-hover:text-brand-600" />
            </Link>
          </StaggerItem>
        ))}
      </Stagger>
      <form action={finishOnboarding} className="flex justify-end">
        <button className="btn-primary"><UserPlus className="h-4 w-4" /> J&apos;ai terminé, aller au tableau de bord</button>
      </form>
    </div>
  );
}
