import { z } from "zod";
import { and, asc, eq, ilike, or, sql } from "drizzle-orm";
import { api } from "@/lib/api-auth";
import { db, schema as s } from "@/lib/db";

export const dynamic = "force-dynamic";

const q = z.object({ q: z.string().max(80).optional(), limit: z.coerce.number().int().min(1).max(100).default(50), offset: z.coerce.number().int().min(0).max(100000).default(0), updatedSince: z.string().datetime().optional() });

/** Lightweight list for search and offline caches; no medical data here (see /patients/{id}). */
export const GET = api("patients.read", async (u, req) => {
  const p = q.parse(Object.fromEntries(new URL(req.url).searchParams));
  const term = p.q?.trim();
  const where = and(
    eq(s.patients.clinicId, u.clinicId), eq(s.patients.archived, false),
    term ? or(ilike(s.patients.lastName, `%${term}%`), ilike(s.patients.firstName, `%${term}%`), ilike(s.patients.phone, `%${term.replace(/\s/g, "")}%`), sql`${s.patients.fileNo}::text = ${term}`) : undefined,
    p.updatedSince ? sql`${s.patients.createdAt} >= ${new Date(p.updatedSince)}` : undefined,
  );
  const rows = await db.select({ id: s.patients.id, fileNo: s.patients.fileNo, firstName: s.patients.firstName, lastName: s.patients.lastName, sex: s.patients.sex,
    birthDate: s.patients.birthDate, phone: s.patients.phone, city: s.patients.city, preferredLang: s.patients.preferredLang })
    .from(s.patients).where(where).orderBy(asc(s.patients.lastName), asc(s.patients.firstName)).limit(p.limit).offset(p.offset);
  return { items: rows, limit: p.limit, offset: p.offset, nextOffset: rows.length === p.limit ? p.offset + p.limit : null };
});
