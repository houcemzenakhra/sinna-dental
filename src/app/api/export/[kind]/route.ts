import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth/session";
import { can } from "@/lib/auth/rbac";
import { audit } from "@/lib/audit";

export const dynamic = "force-dynamic";

/** Owner-only CSV exports so a clinic can always take its data with it. Semicolon + BOM for Excel in French locale. */
const QUERIES = {
  patients: (c: string) => sql`SELECT file_no AS "dossier", last_name AS "nom", first_name AS "prenom", birth_date AS "naissance", sex AS "sexe",
      phone AS "telephone", email, address AS "adresse", city AS "ville", preferred_lang AS "langue", member_no AS "n_assure", created_at AS "cree_le"
    FROM patients WHERE clinic_id = ${c} ORDER BY file_no`,
  treatments: (c: string) => sql`SELECT p.file_no AS "dossier", p.last_name || ' ' || p.first_name AS "patient", t.label AS "acte", t.tooth AS "dent",
      t.price AS "prix_da", t.status AS "statut", t.done_at AS "realise_le"
    FROM treatments t JOIN patients p ON p.id = t.patient_id WHERE t.clinic_id = ${c} ORDER BY t.created_at`,
  payments: (c: string) => sql`SELECT pay.receipt_no AS "recu", pay.created_at AS "date", p.file_no AS "dossier", p.last_name || ' ' || p.first_name AS "patient",
      pay.amount AS "montant_da", pay.method AS "mode", pay.note AS "note"
    FROM payments pay JOIN patients p ON p.id = pay.patient_id WHERE pay.clinic_id = ${c} ORDER BY pay.receipt_no`,
} as const;

const cell = (v: unknown) => {
  if (v === null || v === undefined) return "";
  const s = v instanceof Date ? v.toISOString() : String(v);
  return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export async function GET(_req: Request, { params }: { params: Promise<{ kind: string }> }) {
  const { kind } = await params;
  const u = await getSession();
  if (!u) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!can(u.role, "settings.manage")) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!(kind in QUERIES)) return NextResponse.json({ error: "not found" }, { status: 404 });
  const res = await db.execute(QUERIES[kind as keyof typeof QUERIES](u.clinicId));
  const rows = (res as unknown as { rows: Record<string, unknown>[] }).rows ?? (res as unknown as Record<string, unknown>[]);
  const cols = res.fields?.map((f: { name: string }) => f.name) ?? Object.keys(rows[0] ?? {});
  const body = "﻿" + [cols.join(";"), ...rows.map((r) => cols.map((c) => cell(r[c])).join(";"))].join("\r\n");
  await audit({ clinicId: u.clinicId, userId: u.id, action: "export.csv", details: `${kind}: ${rows.length} lignes` });
  return new NextResponse(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="sinna-${kind}-${new Date().toISOString().slice(0, 10)}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}
