"use server";

import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { db, schema as s } from "@/lib/db";
import { requirePermission } from "@/lib/auth/session";
import { audit } from "@/lib/audit";

export async function finishOnboarding() {
  const u = await requirePermission("settings.manage");
  await db.update(s.clinics).set({ onboarded: true }).where(eq(s.clinics.id, u.clinicId));
  await audit({ clinicId: u.clinicId, userId: u.id, action: "clinic.onboarded" });
  redirect("/app");
}
