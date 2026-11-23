import "server-only";
import { eq } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";

export async function clinicOf(id: string) {
  const [c] = await db.select().from(s.clinics).where(eq(s.clinics.id, id));
  return c;
}
export const isUuid = (x: string) => /^[0-9a-f-]{36}$/i.test(x);
