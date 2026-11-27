import "server-only";
import { Pool } from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

// One pool per serverless instance; Neon's pooled endpoint handles fan-in.
const g = globalThis as unknown as { __sinnaPool?: Pool };
const pool =
  g.__sinnaPool ??
  new Pool({
    connectionString: url,
    max: Number(process.env.DATABASE_POOL_MAX ?? 5),
    idleTimeoutMillis: 10_000,
    // TLS is required for any remote database; DATABASE_SSL=false is for a database on the same private network (Docker).
    ssl: process.env.DATABASE_SSL === "false" || url.includes("localhost") || url.includes("127.0.0.1") ? false : { rejectUnauthorized: true },
  });
g.__sinnaPool = pool;

export const db = drizzle(pool, { schema });
export { schema };
