"use server";

import { z } from "zod";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { db, schema as s } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";
import { run, UserError } from "@/lib/action";
import { assertPatient } from "@/lib/guards";
import { perioStats, sanitizeChart } from "@/lib/perio";

export async function savePerioChart(patientId: string, teeth: unknown, notes: string) {
  return run(async () => {
    const u = await requirePermission("clinical.write");
    z.string().uuid().parse(patientId);
    await assertPatient(u.clinicId, patientId);
    const chart = sanitizeChart(teeth);
    const st = perioStats(chart);
    if (st.sites === 0) throw new UserError("Saisissez au moins une profondeur de poche.");
    const [r] = await db.insert(s.perioCharts).values({ clinicId: u.clinicId, patientId, dentistId: u.id, teeth: chart, notes: z.string().max(1000).parse(notes || "") || null })
      .returning({ id: s.perioCharts.id });
    await audit({ clinicId: u.clinicId, userId: u.id, action: "perio.save", entity: "patient", entityId: patientId,
      details: `${st.sites} sites · PD moy ${st.meanPd} · BOP ${st.bopPct}%` });
    revalidatePath(`/app/patients/${patientId}`);
    return { ok: true, id: r.id, message: "Bilan parodontal enregistré" };
  });
}

export async function deletePerioChart(id: string) {
  return run(async () => {
    const u = await requirePermission("clinical.write");
    z.string().uuid().parse(id);
    const [r] = await db.delete(s.perioCharts).where(and(eq(s.perioCharts.id, id), eq(s.perioCharts.clinicId, u.clinicId))).returning({ patientId: s.perioCharts.patientId });
    if (!r) throw new UserError("Bilan introuvable");
    await audit({ clinicId: u.clinicId, userId: u.id, action: "perio.delete", entity: "patient", entityId: r.patientId });
    revalidatePath(`/app/patients/${r.patientId}`);
    return { ok: true, message: "Bilan supprimé" };
  });
}
