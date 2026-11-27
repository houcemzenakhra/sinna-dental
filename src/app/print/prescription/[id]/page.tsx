import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { db, schema as s } from "@/lib/db";
import { age } from "@/lib/utils";
import { DOC_T, docDate, pickLang } from "@/lib/print-i18n";
import { PrintDoc } from "../../doc";
import { clinicOf, isUuid } from "../../data";

export const metadata = { title: "Ordonnance" };

export default async function Prescription({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ lang?: string }> }) {
  const u = await requirePage("clinical.read");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [r] = await db.select({ rx: s.prescriptions, p: s.patients, dr: s.users.name }).from(s.prescriptions)
    .innerJoin(s.patients, eq(s.patients.id, s.prescriptions.patientId))
    .leftJoin(s.users, eq(s.users.id, s.prescriptions.dentistId))
    .where(and(eq(s.prescriptions.id, id), eq(s.prescriptions.clinicId, u.clinicId)));
  if (!r) notFound();
  const c = await clinicOf(u.clinicId);
  const a = age(r.p.birthDate);
  const lang = pickLang((await searchParams).lang, r.p.preferredLang);
  const t = DOC_T[lang];
  return (
    <PrintDoc clinic={c} lang={lang} path={`/print/prescription/${id}`} title={t.prescription} subtitle={`${c.city ?? ""}${c.city ? ", " : ""}${t.at} ${docDate(r.rx.createdAt, lang)}`}>
      <p className="font-semibold">{r.dr}</p>
      <p className="text-ink-500">{t.dentist}</p>
      <p className="mt-6 text-lg"><b dir="ltr">{r.p.lastName.toUpperCase()} {r.p.firstName}</b>{a !== null && <span className="text-ink-500"> · {a} {t.years}</span>}</p>
      {/* Drug names and dosages stay as the dentist wrote them (usually French/Latin), shown left-to-right. */}
      <ol className="mt-8 space-y-5">
        {r.rx.items.map((it, i) => (
          <li key={i} className="flex gap-4">
            <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-600 font-sans text-sm font-bold text-white">{i + 1}</span>
            <div dir="auto"><p className="text-base font-bold">{it.drug}</p><p className="text-ink-600">{it.dosage}{it.duration && ` — ${t.during} ${it.duration}`}</p></div>
          </li>
        ))}
      </ol>
      {r.rx.notes && <p dir="auto" className="mt-8 rounded-xl bg-ink-50 p-4 text-ink-700">{r.rx.notes}</p>}
      <p className="mt-20 text-end text-ink-500">{t.signature}</p>
    </PrintDoc>
  );
}
