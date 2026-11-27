import { NextResponse } from "next/server";
import { queueTomorrowReminders } from "@/lib/reminders";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Daily at 17:00 UTC (18:00 Algiers): prepares and, if an SMS gateway is configured, sends tomorrow's reminders. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const r = await queueTomorrowReminders();
  return NextResponse.json({ ok: true, ...r, at: new Date().toISOString() });
}
