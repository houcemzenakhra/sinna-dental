import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { db, schema as s } from "@/lib/db";
import { fmtTime } from "@/lib/utils";
import { DOC_T, PAY_METHOD_T, docDA, docDate, pickLang } from "@/lib/print-i18n";
import { PrintDoc } from "../../doc";
import { clinicOf, isUuid } from "../../data";

export const metadata = { title: "Reçu" };

export default async function Receipt({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string }> }) {
  const u = await requirePage("finance.read");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [r] = await db.select({ pay: s.payments, p: s.patients, by: s.users.name }).from(s.payments)
    .innerJoin(s.patients, eq(s.patients.id, s.payments.patientId))
    .leftJoin(s.users, eq(s.users.id, s.payments.receivedBy))
    .where(and(eq(s.payments.id, id), eq(s.payments.clinicId, u.clinicId)));
  if (!r) notFound();
  const c = await clinicOf(u.clinicId);
  const lang = pickLang((await searchParams).lang, r.p.preferredLang);
  const t = DOC_T[lang];
  return (
    <PrintDoc clinic={c} lang={lang} path={`/print/receipt/${id}`} title={t.receipt}
      subtitle={`${t.n} ${String(r.pay.receiptNo).padStart(5, "0")} · ${docDate(r.pay.createdAt, lang)} · ${fmtTime(r.pay.createdAt)}`}>
      <p className="text-ink-500">{t.receivedFrom}</p>
      <p className="text-lg font-bold"><span dir="ltr">{r.p.lastName.toUpperCase()} {r.p.firstName}</span> <span className="text-sm font-normal text-ink-500">· {t.file} {r.p.fileNo}</span></p>
      <div className="mt-8 rounded-2xl border-2 border-brand-200 bg-brand-50 p-6 text-center">
        <p className="text-sm tracking-wide text-ink-500">{t.amount}</p>
        <p className="mt-1 text-4xl font-extrabold text-brand-800" dir="ltr">{docDA(r.pay.amount, lang)}</p>
        <p className="mt-2 text-ink-600">{t.method} : {PAY_METHOD_T[lang][r.pay.method]}</p>
      </div>
      {r.pay.note && <p className="mt-6">{t.object} : {r.pay.note}</p>}
      <div className="mt-16 flex justify-between">
        <p className="text-ink-500">{t.cashier} : {r.by ?? "—"}</p>
        <p className="text-ink-500">{t.stamp}</p>
      </div>
    </PrintDoc>
  );
}
