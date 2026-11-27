import Link from "next/link";
import { CalendarCheck2, Wallet, AlertCircle, UserPlus, ArrowUpRight, PackageX, FlaskConical, Clock } from "lucide-react";
import { requirePage } from "@/lib/auth/session";
import { can } from "@/lib/auth/rbac";
import { dashboardData } from "@/lib/queries";
import { AnimatedNumber, FadeIn, Stagger, StaggerItem } from "@/components/ui";
import { RevenueArea } from "@/components/charts";
import { STATUS_LABEL, STATUS_STYLE, cn, fmtDate, fmtTime } from "@/lib/utils";

export const metadata = { title: "Tableau de bord" };

export default async function Dashboard() {
  const u = await requirePage("dashboard.view");
  const d = await dashboardData(u.clinicId);
  const finance = can(u.role, "finance.read");
  const reports = can(u.role, "reports.read");
  const hour = (new Date().getUTCHours() + 1) % 24; // Algiers is UTC+1, no DST
  const hello = hour < 12 ? "Bonjour" : hour < 18 ? "Bon après-midi" : "Bonsoir";
  const waiting = d.appts.filter((a) => a.status === "arrived").length;
  const inChair = d.appts.filter((a) => a.status === "in_chair").length;
  const done = d.appts.filter((a) => a.status === "done").length;

  const kpis = [
    { label: "Rendez-vous aujourd'hui", value: d.appts.length, icon: CalendarCheck2, tone: "from-brand-400 to-brand-700", sub: `${done} terminés · ${waiting} en attente`, show: true },
    { label: "Encaissé aujourd'hui", value: d.paidToday, fmt: "da" as const, icon: Wallet, tone: "from-mint-400 to-brand-500", sub: `${new Intl.NumberFormat("fr-FR").format(d.paidMonth)} DA ce mois`, show: finance },
    { label: "Soldes impayés", value: d.debtTotal, fmt: "da" as const, icon: AlertCircle, tone: "from-coral-400 to-coral-600", sub: `${d.debtCount} patients concernés`, show: finance, href: "/app/finance?tab=debts" },
    { label: "Nouveaux patients", value: d.newPatients, icon: UserPlus, tone: "from-amber-300 to-amber-500", sub: "ce mois-ci", show: true },
  ].filter((k) => k.show);

  return (
    <div className="space-y-6">
      {!u.clinic.onboarded && u.role === "owner" && (
        <FadeIn>
          <Link href="/app/welcome" className="glass flex items-center gap-3 px-5 py-4 text-sm font-semibold text-brand-800 transition hover:shadow-lift">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-coral-500 text-white">🚀</span>
            Terminez la mise en route de votre cabinet (équipe, tarifs, import des patients)
            <ArrowUpRight className="ml-auto h-4 w-4" />
          </Link>
        </FadeIn>
      )}
      <FadeIn>
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-brand-600 via-brand-700 to-brand-900 p-6 text-white shadow-lift md:p-8">
          <div className="absolute -right-10 -top-16 h-64 w-64 animate-blob rounded-full bg-mint-400/30 blur-3xl" />
          <div className="absolute -bottom-20 right-1/3 h-56 w-56 animate-blob rounded-full bg-coral-400/30 blur-3xl [animation-delay:-8s]" />
          <div className="relative flex flex-col justify-between gap-6 md:flex-row md:items-end">
            <div>
              <p className="text-sm font-medium text-mint-200">{u.clinicName}</p>
              <h1 className="mt-1 text-3xl font-extrabold tracking-tight md:text-4xl">{hello}, {u.name.split(" ").slice(0, 2).join(" ")}</h1>
              <p className="mt-2 max-w-xl text-brand-100">
                {d.appts.length === 0 ? "Aucun rendez-vous aujourd'hui." : `${d.appts.length - done} rendez-vous restent aujourd'hui. ${inChair ? `${inChair} patient au fauteuil.` : ""}`}
              </p>
            </div>
            <div className="flex gap-3">
              {can(u.role, "agenda.write") && <Link href="/app/agenda?new=1" className="btn h-11 bg-white text-brand-800 shadow-lg hover:bg-mint-50">Nouveau rendez-vous</Link>}
              {can(u.role, "patients.write") && <Link href="/app/patients/new" className="btn h-11 border border-white/30 bg-white/10 text-white backdrop-blur hover:bg-white/20">Nouveau patient</Link>}
            </div>
          </div>
        </div>
      </FadeIn>

      <Stagger className={cn("grid gap-4 sm:grid-cols-2", kpis.length === 4 ? "xl:grid-cols-4" : "xl:grid-cols-2")}>
        {kpis.map((k) => {
          const inner = (
            <div className="card group relative h-full overflow-hidden p-5 transition hover:-translate-y-0.5 hover:shadow-lift">
              <div className="flex items-start justify-between">
                <span className={`grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br ${k.tone} text-white shadow-md`}><k.icon className="h-5 w-5" /></span>
                {k.href && <ArrowUpRight className="h-4 w-4 text-ink-300 transition group-hover:text-brand-600" />}
              </div>
              <p className="mt-4 text-sm font-medium text-ink-500">{k.label}</p>
              <p className="mt-1 text-2xl font-extrabold tracking-tight text-ink-950"><AnimatedNumber value={k.value} format={k.fmt} /></p>
              <p className="mt-1 text-xs text-ink-400">{k.sub}</p>
            </div>
          );
          return <StaggerItem key={k.label}>{k.href ? <Link href={k.href}>{inner}</Link> : inner}</StaggerItem>;
        })}
      </Stagger>

      <div className="grid gap-6 xl:grid-cols-[1.6fr_1fr]">
        <FadeIn delay={0.1} className="card p-5">
          {reports ? (
            <>
              <div className="mb-2 flex items-center justify-between">
                <div><h2 className="font-bold text-ink-950">Activité sur 6 mois</h2><p className="text-xs text-ink-500">Soins réalisés et montants encaissés</p></div>
                <Link href="/app/reports" className="btn-ghost h-8 text-xs">Rapports <ArrowUpRight className="h-3.5 w-3.5" /></Link>
              </div>
              <RevenueArea data={d.revenue} />
            </>
          ) : (
            <TodayList appts={d.appts} big />
          )}
        </FadeIn>

        <FadeIn delay={0.15} className="space-y-6">
          {reports && <div className="card p-5"><TodayList appts={d.appts} /></div>}
          {can(u.role, "inventory.read") && d.lowStock.length > 0 && (
            <div className="card p-5">
              <h3 className="mb-3 flex items-center gap-2 font-bold text-ink-950"><PackageX className="h-4 w-4 text-coral-500" /> Stock bas</h3>
              <ul className="space-y-2">
                {d.lowStock.map((i) => (
                  <li key={i.id} className="flex items-center justify-between text-sm">
                    <span className="text-ink-700">{i.name}</span>
                    <span className="chip bg-coral-50 text-coral-700">{i.quantity} / {i.minQuantity}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {can(u.role, "lab.read") && d.labDue.length > 0 && (
            <div className="card p-5">
              <h3 className="mb-3 flex items-center gap-2 font-bold text-ink-950"><FlaskConical className="h-4 w-4 text-brand-600" /> Travaux laboratoire en cours</h3>
              <ul className="space-y-2.5">
                {d.labDue.map((l) => (
                  <li key={l.id} className="flex items-center justify-between gap-2 text-sm">
                    <span className="min-w-0 truncate text-ink-700"><b>{l.last}</b> · {l.item}</span>
                    <span className="shrink-0 text-xs text-ink-400">{fmtDate(l.dueDate)}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </FadeIn>
      </div>
    </div>
  );
}

type Appt = Awaited<ReturnType<typeof dashboardData>>["appts"][number];
function TodayList({ appts, big }: { appts: Appt[]; big?: boolean }) {
  return (
    <>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="flex items-center gap-2 font-bold text-ink-950"><Clock className="h-4 w-4 text-brand-600" /> Aujourd&apos;hui</h2>
        <Link href="/app/agenda" className="btn-ghost h-8 text-xs">Agenda <ArrowUpRight className="h-3.5 w-3.5" /></Link>
      </div>
      {appts.length === 0 && <p className="py-8 text-center text-sm text-ink-400">Journée libre 🌿</p>}
      <ul className={cn("space-y-1 overflow-y-auto pr-1", big ? "max-h-[420px]" : "max-h-72")}>
        {appts.map((a) => (
          <li key={a.id}>
            <Link href={`/app/patients/${a.patientId}`} className="flex items-center gap-3 rounded-xl p-2 transition hover:bg-brand-50/60">
              <span className="w-12 text-sm font-bold tabular-nums text-ink-900">{fmtTime(a.startsAt)}</span>
              <span className="h-8 w-1 rounded-full" style={{ background: a.color ?? "#0fa394" }} />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-ink-900">{a.first} {a.last}</span>
                <span className="block truncate text-xs text-ink-500">{a.type} · Fauteuil {a.chair}</span>
              </span>
              <span className={cn("chip shrink-0", STATUS_STYLE[a.status])}>{STATUS_LABEL[a.status]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
