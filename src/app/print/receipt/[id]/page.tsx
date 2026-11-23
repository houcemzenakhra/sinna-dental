import { notFound } from "next/navigation";
import { and, eq } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { db, schema as s } from "@/lib/db";
import { PAY_METHOD_LABEL, formatDA, fmtDateTime } from "@/lib/utils";
import { PrintDoc } from "../../doc";
import { clinicOf, isUuid } from "../../data";

export const metadata = { title: "Reçu" };

export default async function Receipt({ params }: { params: Promise<{ id: string }> }) {
  const u = await requirePage("finance.read");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [r] = await db.select({ pay: s.payments, p: s.patients, by: s.users.name }).from(s.payments)
    .innerJoin(s.patients, eq(s.patients.id, s.payments.patientId))
    .leftJoin(s.users, eq(s.users.id, s.payments.receivedBy))
    .where(and(eq(s.payments.id, id), eq(s.payments.clinicId, u.clinicId)));
  if (!r) notFound();
  const c = await clinicOf(u.clinicId);
  return (
    <PrintDoc clinic={c} title="Reçu de paiement" subtitle={`N° ${String(r.pay.receiptNo).padStart(5, "0")} · ${fmtDateTime(r.pay.createdAt)}`}>
      <p className="text-ink-500">Reçu de</p>
      <p className="text-lg font-bold">{r.p.lastName.toUpperCase()} {r.p.firstName} <span className="text-sm font-normal text-ink-500">· dossier n° {r.p.fileNo}</span></p>
      <div className="mt-8 rounded-2xl border-2 border-brand-200 bg-brand-50 p-6 text-center">
        <p className="text-sm uppercase tracking-wide text-ink-500">Montant reçu</p>
        <p className="mt-1 text-4xl font-extrabold text-brand-800">{formatDA(r.pay.amount)}</p>
        <p className="mt-2 text-ink-600">Mode : {PAY_METHOD_LABEL[r.pay.method]}</p>
      </div>
      {r.pay.note && <p className="mt-6">Objet : {r.pay.note}</p>}
      <div className="mt-16 flex justify-between">
        <p className="text-ink-500">Encaissé par : {r.by ?? "—"}</p>
        <p className="text-ink-500">Cachet et signature</p>
      </div>
    </PrintDoc>
  );
}
