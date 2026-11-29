import { and, desc, eq, gte, inArray, lt } from "drizzle-orm";
import { requirePage } from "@/lib/auth/session";
import { can } from "@/lib/auth/rbac";
import { db, schema as s } from "@/lib/db";
import { clinicDentists } from "@/lib/queries";
import { BookingView } from "./booking-view";

export const metadata = { title: "RDV en ligne & liste d'attente" };

export default async function BookingPage() {
  const u = await requirePage("booking.manage");
  const now = new Date();
  const [[clinic], open, handled, freed, dentists] = await Promise.all([
    db.select().from(s.clinics).where(eq(s.clinics.id, u.clinicId)),
    db.select().from(s.bookingRequests).where(and(eq(s.bookingRequests.clinicId, u.clinicId), inArray(s.bookingRequests.status, ["new", "contacted"])))
      .orderBy(s.bookingRequests.createdAt),
    db.select().from(s.bookingRequests).where(and(eq(s.bookingRequests.clinicId, u.clinicId), inArray(s.bookingRequests.status, ["booked", "declined"])))
      .orderBy(desc(s.bookingRequests.handledAt)).limit(25),
    // Cancellations in the coming week are the slots worth offering to the waitlist.
    db.select({ id: s.appointments.id, startsAt: s.appointments.startsAt, endsAt: s.appointments.endsAt }).from(s.appointments)
      .where(and(eq(s.appointments.clinicId, u.clinicId), eq(s.appointments.status, "cancelled"), gte(s.appointments.startsAt, now), lt(s.appointments.startsAt, new Date(now.getTime() + 7 * 86400_000))))
      .orderBy(s.appointments.startsAt).limit(12),
    clinicDentists(u.clinicId),
  ]);
  const iso = (d: Date | null) => d?.toISOString() ?? null;
  const row = (r: typeof open[number]) => ({ id: r.id, kind: r.kind, source: r.source, firstName: r.firstName, lastName: r.lastName, phone: r.phone, reason: r.reason,
    startsAt: iso(r.startsAt), flexibility: r.flexibility, status: r.status, patientId: r.patientId, createdAt: r.createdAt.toISOString(), handledAt: iso(r.handledAt) });
  return (
    <BookingView
      appUrl={process.env.APP_URL ?? ""}
      clinicName={clinic.name}
      canSettings={can(u.role, "settings.manage")}
      settings={{ enabled: clinic.bookingEnabled, slug: clinic.bookingSlug ?? "", slotMin: clinic.bookingSlotMin, message: clinic.bookingMessage ?? "" }}
      requests={open.filter((r) => r.kind === "booking").map(row)}
      waitlist={open.filter((r) => r.kind === "waitlist").map(row)}
      handled={handled.map(row)}
      freed={freed.map((f) => ({ id: f.id, startsAt: f.startsAt.toISOString(), minutes: Math.round((f.endsAt.getTime() - f.startsAt.getTime()) / 60000) }))}
      dentists={dentists.map((d) => ({ id: d.id, name: d.name }))}
    />
  );
}
