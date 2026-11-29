import { notFound } from "next/navigation";
import { and, asc, eq } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { db, schema as s } from "@/lib/db";
import { DOC_T, docDA, docDate, pickLang } from "@/lib/print-i18n";
import { PrintDoc } from "../../doc";
import { clinicOf, isUuid } from "../../data";

export const metadata = { title: "Échéancier" };

const L = {
  fr: { title: "Échéancier de paiement", total: "Montant total", n: "N°", due: "Échéance", amount: "Montant", status: "État", paid: "Payée le", open: "À payer",
    agree: "Le patient s'engage à régler les échéances ci-dessus aux dates indiquées.", patient: "Signature du patient", clinic: "Cachet du cabinet" },
  ar: { title: "جدول الدفع بالتقسيط", total: "المبلغ الإجمالي", n: "رقم", due: "تاريخ الاستحقاق", amount: "المبلغ", status: "الحالة", paid: "دُفع في", open: "غير مدفوع",
    agree: "يلتزم المريض بتسديد الأقساط المذكورة أعلاه في التواريخ المحددة.", patient: "توقيع المريض", clinic: "ختم العيادة" },
};

export default async function Schedule({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string }> }) {
  const u = await requirePage("finance.read");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [r] = await db.select({ pp: s.paymentPlans, p: s.patients }).from(s.paymentPlans).innerJoin(s.patients, eq(s.patients.id, s.paymentPlans.patientId))
    .where(and(eq(s.paymentPlans.id, id), eq(s.paymentPlans.clinicId, u.clinicId)));
  if (!r) notFound();
  const rows = await db.select().from(s.installments).where(eq(s.installments.paymentPlanId, id)).orderBy(asc(s.installments.seq));
  const c = await clinicOf(u.clinicId);
  const lang = pickLang((await searchParams).lang, r.p.preferredLang);
  const t = L[lang], d = DOC_T[lang];
  return (
    <PrintDoc clinic={c} lang={lang} path={`/print/schedule/${id}`} title={t.title} subtitle={docDate(r.pp.createdAt, lang)}>
      <p className="text-lg font-bold"><span dir="ltr">{r.p.lastName.toUpperCase()} {r.p.firstName}</span> <span className="text-sm font-normal text-ink-500">· {d.file} {r.p.fileNo}</span></p>
      <p className="mt-1 text-ink-600">{r.pp.label} · {t.total} : <b dir="ltr">{docDA(r.pp.total, lang)}</b></p>
      <table className="mt-6 w-full border-collapse text-start">
        <thead><tr className="border-b-2 border-brand-600 text-ink-600">
          <th className="py-2 text-start">{t.n}</th><th className="py-2 text-start">{t.due}</th><th className="py-2 text-end">{t.amount}</th><th className="py-2 text-end">{t.status}</th></tr></thead>
        <tbody>
          {rows.map((i) => (
            <tr key={i.id} className="border-b border-ink-100">
              <td className="py-2">{i.seq}</td><td className="py-2">{docDate(i.dueDate, lang)}</td>
              <td className="py-2 text-end font-semibold" dir="ltr">{docDA(i.amount, lang)}</td>
              <td className="py-2 text-end">{i.paidAt ? `${t.paid} ${docDate(i.paidAt, lang)}` : t.open}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-8 text-ink-600">{t.agree}</p>
      <div className="mt-16 flex justify-between text-ink-500"><p>{t.patient}</p><p>{t.clinic}</p></div>
    </PrintDoc>
  );
}
