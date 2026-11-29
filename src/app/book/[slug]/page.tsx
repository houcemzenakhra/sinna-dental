import { notFound } from "next/navigation";
import { and, eq, gte, inArray, lt, notInArray, sql } from "drizzle-orm";
import { db, schema as s } from "@/lib/db";
import { freeSlots } from "@/lib/booking";
import { BookingForm } from "./booking-form";

export const dynamic = "force-dynamic";

async function load(slug: string) {
  if (!/^[a-z0-9-]{2,40}$/.test(slug)) return null;
  const [c] = await db.select({ id: s.clinics.id, name: s.clinics.name, address: s.clinics.address, city: s.clinics.city, phone: s.clinics.phone,
    workStart: s.clinics.workStart, workEnd: s.clinics.workEnd, slotMin: s.clinics.bookingSlotMin, message: s.clinics.bookingMessage, enabled: s.clinics.bookingEnabled })
    .from(s.clinics).where(eq(s.clinics.bookingSlug, slug));
  return c?.enabled ? c : null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const c = await load((await params).slug);
  return { title: c ? `Prendre rendez-vous · ${c.name}` : "Prise de rendez-vous" };
}

export default async function BookPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const c = await load(slug);
  if (!c) notFound();
  const now = new Date();
  const horizon = new Date(now.getTime() + 21 * 86400_000);
  const [busy, [{ n }], pending] = await Promise.all([
    db.select({ start: s.appointments.startsAt, end: s.appointments.endsAt }).from(s.appointments)
      .where(and(eq(s.appointments.clinicId, c.id), gte(s.appointments.endsAt, now), lt(s.appointments.startsAt, horizon), notInArray(s.appointments.status, ["cancelled", "no_show"]))),
    db.select({ n: sql<number>`count(*)::int` }).from(s.users)
      .where(and(eq(s.users.clinicId, c.id), eq(s.users.active, true), inArray(s.users.role, ["owner", "dentist"]))),
    // Unconfirmed online requests hold their slot too, so two people can't grab the same hour.
    db.select({ start: s.bookingRequests.startsAt }).from(s.bookingRequests)
      .where(and(eq(s.bookingRequests.clinicId, c.id), eq(s.bookingRequests.status, "new"), gte(s.bookingRequests.startsAt, now))),
  ]);
  const slotMs = c.slotMin * 60000;
  const days = freeSlots({
    now, days: 12, workStart: c.workStart, workEnd: c.workEnd, slotMin: c.slotMin, capacity: n,
    busy: [...busy, ...pending.filter((p) => p.start).map((p) => ({ start: p.start!, end: new Date(p.start!.getTime() + slotMs) }))],
  });
  return (
    <BookingForm slug={slug} clinic={{ name: c.name, address: [c.address, c.city].filter(Boolean).join(", "), phone: c.phone, message: c.message }} days={days} />
  );
}
