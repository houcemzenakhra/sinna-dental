import { asc, eq } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { can } from "@/lib/auth/rbac";
import { db, schema as s } from "@/lib/db";
import { StockTable } from "./stock-table";

export const metadata = { title: "Stock" };

export default async function Inventory() {
  const u = await requirePage("inventory.read");
  const items = await db.select().from(s.inventory).where(eq(s.inventory.clinicId, u.clinicId)).orderBy(asc(s.inventory.category), asc(s.inventory.name));
  return <StockTable items={items} canWrite={can(u.role, "inventory.write")} />;
}
