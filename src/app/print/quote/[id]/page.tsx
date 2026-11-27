import { notFound } from "next/navigation";
import { and, asc, eq, ne } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { db, schema as s } from "@/lib/db";
import { DOC_T, docDA, docDate, pickLang } from "@/lib/print-i18n";
import { PrintDoc } from "../../doc";
import { clinicOf, isUuid } from "../../data";

export const metadata = { title: "Devis" };

export default async function Quote({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string }> }) {
  const u = await requirePage("clinical.read");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [r] = await db.select({ plan: s.plans, p: s.patients }).from(s.plans)
    .innerJoin(s.patients, eq(s.patients.id, s.plans.patientId))
    .where(and(eq(s.plans.id, id), eq(s.plans.clinicId, u.clinicId)));
  if (!r) notFound();
  const items = await db.select().from(s.treatments)
    .where(and(eq(s.treatments.planId, id), eq(s.treatments.clinicId, u.clinicId), ne(s.treatments.status, "cancelled")))
    .orderBy(asc(s.treatments.createdAt));
  const total = items.reduce((a, t) => a + t.price, 0);
  const c = await clinicOf(u.clinicId);
  const lang = pickLang((await searchParams).lang, r.p.preferredLang);
  const t = DOC_T[lang];
  return (
    <PrintDoc clinic={c} lang={lang} path={`/print/quote/${id}`} title={t.quote} subtitle={`${docDate(r.plan.createdAt, lang)} · ${t.valid}`}
      footer={<p>{t.quoteNote}</p>}>
      <p className="text-lg"><b dir="ltr">{r.p.lastName.toUpperCase()} {r.p.firstName}</b> <span className="text-ink-500">· {t.file} {r.p.fileNo}</span></p>
      <p className="mt-1 text-ink-600">{t.plan} : <b dir="auto">{r.plan.title}</b></p>
      <table className="mt-6 w-full border-collapse">
        <thead><tr className="bg-brand-600 text-start text-white"><th className="p-2 text-start">{t.act}</th><th className="p-2 text-start">{t.tooth}</th><th className="p-2 text-end">{t.price}</th></tr></thead>
        <tbody>
          {items.map((x) => (
            <tr key={x.id} className="border-b border-ink-100"><td className="p-2" dir="auto">{x.label}</td><td className="p-2">{x.tooth ?? "—"}</td><td className="p-2 text-end tabular-nums" dir="ltr">{docDA(x.price, lang)}</td></tr>
          ))}
        </tbody>
        <tfoot><tr><td colSpan={2} className="p-2 text-end font-bold">{t.total}</td><td className="p-2 text-end text-lg font-extrabold text-brand-800" dir="ltr">{docDA(total, lang)}</td></tr></tfoot>
      </table>
      <div className="mt-16 grid grid-cols-2 gap-8 text-ink-500">
        <p>{t.agree}<br /><br />{t.dateSign}</p>
        <p className="text-end">{t.practitioner}</p>
      </div>
    </PrintDoc>
  );
}
