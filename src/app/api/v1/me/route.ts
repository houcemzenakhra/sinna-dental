import { eq } from "drizzle-orm";
import { api } from "@/lib/api-auth";
import { ROLE_PERMISSIONS } from "@/lib/auth/rbac";
import { db, schema as s } from "@/lib/db";

export const dynamic = "force-dynamic";

export const GET = api("dashboard.view", async (u) => {
  const [c] = await db.select({ id: s.clinics.id, name: s.clinics.name, city: s.clinics.city, workStart: s.clinics.workStart, workEnd: s.clinics.workEnd }).from(s.clinics).where(eq(s.clinics.id, u.clinicId));
  return { user: { id: u.id, name: u.name, email: u.email, role: u.role, permissions: ROLE_PERMISSIONS[u.role] }, clinic: c, apiVersion: 1 };
});
