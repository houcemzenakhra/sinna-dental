import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { and, asc, eq } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { db, schema as s } from "@/lib/db";
import { fmtDate } from "@/lib/utils";
import { PrintDoc } from "../../doc";
import { clinicOf, isUuid } from "../../data";

export const metadata = { title: "Étiquettes de stérilisation" };

export default async function SteriLabels({ params }: { params: Promise<{ id: string }> }) {
  const u = await requirePage("steri.manage");
  const { id } = await params;
  if (!isUuid(id)) notFound();
  const [c] = await db.select().from(s.steriCycles).where(and(eq(s.steriCycles.id, id), eq(s.steriCycles.clinicId, u.clinicId)));
  if (!c) notFound();
  const packs = await db.select().from(s.steriPacks).where(eq(s.steriPacks.cycleId, c.id)).orderBy(asc(s.steriPacks.code));
  const qrs = await Promise.all(packs.map((p) => QRCode.toDataURL(p.code, { margin: 0, width: 160, errorCorrectionLevel: "M" })));
  const clinic = await clinicOf(u.clinicId);
  return (
    <PrintDoc clinic={clinic} lang="fr" path={`/print/steri/${id}`} title={`Cycle n° ${c.cycleNo}`} subtitle={`${c.sterilizer} · ${c.program} · ${fmtDate(c.createdAt)}`}>
      <div className="grid grid-cols-3 gap-3">
        {packs.map((p, i) => (
          <div key={p.id} className="flex items-center gap-3 rounded-lg border border-dashed border-ink-300 p-2" style={{ breakInside: "avoid" }}>
            <img src={qrs[i]} alt={p.code} className="h-20 w-20" />
            <div className="min-w-0 text-[11px] leading-tight">
              <p className="font-mono text-sm font-bold">{p.code}</p>
              <p className="truncate font-semibold">{p.contents}</p>
              <p>Stérilisé : {fmtDate(c.createdAt)}</p>
              <p>À utiliser avant : <b>{fmtDate(p.expiresOn)}</b></p>
            </div>
          </div>
        ))}
      </div>
    </PrintDoc>
  );
}
