"use server";

import { z } from "zod";
import { and, eq, gt, gte, inArray, lt, notInArray, sql } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { fromAlgLocal } from "@/lib/utils";
import { normalizeMobile } from "@/lib/booking";
import { ipFingerprint } from "@/lib/public-guard";

const schema = z.object({
  slug: z.string().regex(/^[a-z0-9-]{2,40}$/),
  firstName: z.string().trim().min(2, "Prénom requis").max(40),
  lastName: z.string().trim().min(2, "Nom requis").max(40),
  phone: z.string().trim().max(20),
  reason: z.string().trim().max(200).optional().default(""),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional().or(z.literal("")),
  time: z.string().regex(/^\d{2}:\d{2}$/).optional().or(z.literal("")),
  waitlist: z.boolean().default(false),
  flexibility: z.string().trim().max(80).optional().default(""),
  website: z.string().max(0).optional().default(""), // honeypot
});

export type BookingResult = { ok: true; kind: "booking" | "waitlist" } | { ok: false; error: string };

export async function requestBooking(input: z.input<typeof schema>): Promise<BookingResult> {
  const parsed = schema.safeParse(input);
  if (!parsed.success) return { ok: false, error: parsed.error.issues[0]?.message ?? "Formulaire incomplet" };
  const d = parsed.data;
  if (d.website) return { ok: true, kind: "booking" }; // silently drop bots
  const phone = normalizeMobile(d.phone);
  if (!phone) return { ok: false, error: "Numéro de mobile invalide (ex. 0550 12 34 56)" };

  const [c] = await db.select({ id: s.clinics.id, slotMin: s.clinics.bookingSlotMin, enabled: s.clinics.bookingEnabled })
    .from(s.clinics).where(eq(s.clinics.bookingSlug, d.slug));
  if (!c?.enabled) return { ok: false, error: "La prise de rendez-vous en ligne n'est pas disponible pour ce cabinet." };

  const ipHash = await ipFingerprint();
  const since = new Date(Date.now() - 24 * 3600_000);
  const [{ n }] = await db.select({ n: sql<number>`count(*)::int` }).from(s.bookingRequests)
    .where(and(eq(s.bookingRequests.clinicId, c.id), gt(s.bookingRequests.createdAt, since),
      sql`(${s.bookingRequests.ipHash} = ${ipHash} OR ${s.bookingRequests.phone} = ${phone})`));
  if (n >= 3) return { ok: false, error: "Vous avez déjà envoyé plusieurs demandes aujourd'hui. Le cabinet vous rappellera." };

  let startsAt: Date | null = null;
  if (!d.waitlist) {
    if (!d.date || !d.time) return { ok: false, error: "Choisissez un créneau ou inscrivez-vous sur la liste d'attente." };
    startsAt = fromAlgLocal(d.date, d.time);
    if (Number.isNaN(startsAt.getTime()) || startsAt.getTime() < Date.now() + 60 * 60000 || startsAt.getTime() > Date.now() + 30 * 86400_000)
      return { ok: false, error: "Ce créneau n'est plus disponible." };
    const end = new Date(startsAt.getTime() + c.slotMin * 60000);
    const [[{ taken }], [{ cap }], [{ held }]] = await Promise.all([
      db.select({ taken: sql<number>`count(*)::int` }).from(s.appointments).where(and(eq(s.appointments.clinicId, c.id),
        lt(s.appointments.startsAt, end), gt(s.appointments.endsAt, startsAt), notInArray(s.appointments.status, ["cancelled", "no_show"]))),
      db.select({ cap: sql<number>`count(*)::int` }).from(s.users).where(and(eq(s.users.clinicId, c.id), eq(s.users.active, true), inArray(s.users.role, ["owner", "dentist"]))),
      db.select({ held: sql<number>`count(*)::int` }).from(s.bookingRequests).where(and(eq(s.bookingRequests.clinicId, c.id), eq(s.bookingRequests.status, "new"),
        gte(s.bookingRequests.startsAt, new Date(startsAt.getTime() - c.slotMin * 60000 + 1)), lt(s.bookingRequests.startsAt, end))),
    ]);
    if (taken + held >= Math.max(1, cap)) return { ok: false, error: "Ce créneau vient d'être pris. Choisissez-en un autre." };
  }

  await db.insert(s.bookingRequests).values({
    clinicId: c.id, kind: d.waitlist ? "waitlist" : "booking", source: "online",
    firstName: d.firstName, lastName: d.lastName.toUpperCase(), phone, reason: d.reason || null,
    startsAt, flexibility: d.waitlist ? d.flexibility || null : null, ipHash,
  });
  return { ok: true, kind: d.waitlist ? "waitlist" : "booking" };
}
