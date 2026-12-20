import "server-only";
import { and, eq, gt, gte, inArray, lt, notInArray, sql } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { freeSlots } from "@/lib/booking";

/** True when the slot is still bookable: fewer overlapping appointments + held requests than active dentists. */
export async function slotAvailable(clinicId: string, start: Date, slotMin: number) {
  const end = new Date(start.getTime() + slotMin * 60000);
  const [[{ taken }], [{ cap }], [{ held }]] = await Promise.all([
    db.select({ taken: sql<number>`count(*)::int` }).from(s.appointments).where(and(eq(s.appointments.clinicId, clinicId),
      lt(s.appointments.startsAt, end), gt(s.appointments.endsAt, start), notInArray(s.appointments.status, ["cancelled", "no_show"]))),
    db.select({ cap: sql<number>`count(*)::int` }).from(s.users).where(and(eq(s.users.clinicId, clinicId), eq(s.users.active, true), inArray(s.users.role, ["owner", "dentist"]))),
    db.select({ held: sql<number>`count(*)::int` }).from(s.bookingRequests).where(and(eq(s.bookingRequests.clinicId, clinicId), eq(s.bookingRequests.status, "new"),
      gte(s.bookingRequests.startsAt, new Date(start.getTime() - slotMin * 60000 + 1)), lt(s.bookingRequests.startsAt, end))),
  ]);
  return taken + held < Math.max(1, cap);
}

/** The same free slots the public booking page shows, for the next `days` working days. */
export async function clinicFreeSlots(clinicId: string, days = 12) {
  const [c] = await db.select({ workStart: s.clinics.workStart, workEnd: s.clinics.workEnd, slotMin: s.clinics.bookingSlotMin }).from(s.clinics).where(eq(s.clinics.id, clinicId));
  const now = new Date();
  const horizon = new Date(now.getTime() + (days + 9) * 86400_000);
  const [busy, [{ n }], pending] = await Promise.all([
    db.select({ start: s.appointments.startsAt, end: s.appointments.endsAt }).from(s.appointments)
      .where(and(eq(s.appointments.clinicId, clinicId), gte(s.appointments.endsAt, now), lt(s.appointments.startsAt, horizon), notInArray(s.appointments.status, ["cancelled", "no_show"]))),
    db.select({ n: sql<number>`count(*)::int` }).from(s.users).where(and(eq(s.users.clinicId, clinicId), eq(s.users.active, true), inArray(s.users.role, ["owner", "dentist"]))),
    db.select({ start: s.bookingRequests.startsAt }).from(s.bookingRequests)
      .where(and(eq(s.bookingRequests.clinicId, clinicId), eq(s.bookingRequests.status, "new"), gte(s.bookingRequests.startsAt, now))),
  ]);
  const slotMs = c.slotMin * 60000;
  return {
    slotMin: c.slotMin,
    days: freeSlots({ now, days, workStart: c.workStart, workEnd: c.workEnd, slotMin: c.slotMin, capacity: n,
      busy: [...busy, ...pending.filter((p) => p.start).map((p) => ({ start: p.start!, end: new Date(p.start!.getTime() + slotMs) }))] }),
  };
}
