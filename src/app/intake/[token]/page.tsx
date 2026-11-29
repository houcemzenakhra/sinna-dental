import { createHash } from "node:crypto";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { IntakeForm } from "./intake-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Questionnaire médical", robots: { index: false } };

export default async function IntakePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const valid = /^[A-Za-z0-9_-]{20,64}$/.test(token);
  const [f] = valid ? await db.select({ status: s.intakeForms.status, expiresAt: s.intakeForms.expiresAt, lang: s.intakeForms.lang,
    firstName: s.patients.firstName, clinic: s.clinics.name })
    .from(s.intakeForms).innerJoin(s.patients, eq(s.patients.id, s.intakeForms.patientId)).innerJoin(s.clinics, eq(s.clinics.id, s.intakeForms.clinicId))
    .where(eq(s.intakeForms.tokenHash, createHash("sha256").update(token).digest("hex"))) : [];
  const open = !!f && f.status === "pending" && f.expiresAt.getTime() > Date.now();
  return <IntakeForm token={token} open={open} lang={(f?.lang as "fr" | "ar") ?? "fr"} firstName={open ? f!.firstName : ""} clinic={f?.clinic ?? ""} />;
}
