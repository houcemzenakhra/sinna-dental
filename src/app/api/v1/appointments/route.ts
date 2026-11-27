import { z } from "zod";
import { and, asc, eq, gte, lt } from "drizzle-orm";
import { api } from "@/lib/api-auth";
import { db, schema as s } from "@/lib/db";
import { algDateStr, fromAlgLocal } from "@/lib/utils";

export const dynamic = "force-dynamic";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "YYYY-MM-DD");
const q = z.object({ from: day.optional(), to: day.optional(), dentistId: z.string().uuid().optional() });

/** Appointments between two Algiers dates (inclusive), max 31 days; defaults to today. */
export const GET = api("agenda.read", async (u, req) => {
  const p = q.parse(Object.fromEntries(new URL(req.url).searchParams));
  const from = fromAlgLocal(p.from ?? algDateStr(new Date()), "00:00");
  const to = new Date(fromAlgLocal(p.to ?? p.from ?? algDateStr(new Date()), "00:00").getTime() + 86400_000);
  if (to <= from || to.getTime() - from.getTime() > 31 * 86400_000) throw new z.ZodError([{ code: "custom", path: ["to"], message: "Range must be 1 to 31 days" }]);
  const rows = await db.select({
    id: s.appointments.id, startsAt: s.appointments.startsAt, endsAt: s.appointments.endsAt, type: s.appointments.type, status: s.appointments.status,
    chair: s.appointments.chair, notes: s.appointments.notes, dentistId: s.appointments.dentistId, dentistName: s.users.name,
    patient: { id: s.patients.id, firstName: s.patients.firstName, lastName: s.patients.lastName, phone: s.patients.phone, fileNo: s.patients.fileNo },
  }).from(s.appointments).innerJoin(s.patients, eq(s.patients.id, s.appointments.patientId)).leftJoin(s.users, eq(s.users.id, s.appointments.dentistId))
    .where(and(eq(s.appointments.clinicId, u.clinicId), gte(s.appointments.startsAt, from), lt(s.appointments.startsAt, to), p.dentistId ? eq(s.appointments.dentistId, p.dentistId) : undefined))
    .orderBy(asc(s.appointments.startsAt));
  return { items: rows, from: from.toISOString(), to: to.toISOString() };
});
