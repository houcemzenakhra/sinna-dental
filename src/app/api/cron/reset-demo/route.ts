import { NextResponse } from "next/server";
import { sql } from "drizzle-orm";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";

/** Daily reset of the public demo clinic (Vercel Cron). Requires CRON_SECRET and DEMO_MODE. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (process.env.DEMO_MODE !== "true" || !secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  await db.execute(sql`SELECT sinna_seed_demo()`);
  return NextResponse.json({ ok: true, at: new Date().toISOString() });
}
