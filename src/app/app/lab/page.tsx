import { and, desc, eq } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { can } from "@/lib/auth/rbac";
import { db, schema as s } from "@/lib/db";
import { LabBoard } from "./lab-board";

export const metadata = { title: "Prothèses & labo" };

export default async function Lab() {
  const u = await requirePage("lab.read");
  const rows = await db.select({ o: s.labOrders, first: s.patients.firstName, last: s.patients.lastName })
    .from(s.labOrders).innerJoin(s.patients, eq(s.patients.id, s.labOrders.patientId))
    .where(and(eq(s.labOrders.clinicId, u.clinicId))).orderBy(desc(s.labOrders.createdAt)).limit(300);
  return (
    <LabBoard
      canWrite={can(u.role, "lab.write")}
      showCost={can(u.role, "finance.read")}
      orders={rows.map((r) => ({ ...r.o, createdAt: r.o.createdAt.toISOString(), patient: `${r.last.toUpperCase()} ${r.first}` }))}
    />
  );
}
