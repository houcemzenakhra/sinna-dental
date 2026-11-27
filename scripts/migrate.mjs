// Applies drizzle/NNNN_*.sql in order and records them in _migrations.
// Usage: DATABASE_URL=postgres://... node scripts/migrate.mjs [--seed]
import { readFileSync, readdirSync } from "node:fs";
import pg from "pg";

const url = process.env.DATABASE_URL;
if (!url) { console.error("DATABASE_URL is required"); process.exit(1); }
const local = process.env.DATABASE_SSL === "false" || /localhost|127\.0\.0\.1|@db[:/]/.test(url);
const client = new pg.Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: true } });
await client.connect();

await client.query(`CREATE TABLE IF NOT EXISTS _migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())`);
const done = new Set((await client.query("SELECT name FROM _migrations")).rows.map((r) => r.name));

// Databases created before this runner existed already have the first migration.
if (!done.has("0000_init.sql")) {
  const { rows } = await client.query("SELECT to_regclass('public.clinics') AS t");
  if (rows[0].t) { await client.query("INSERT INTO _migrations (name) VALUES ('0000_init.sql')"); done.add("0000_init.sql"); }
}

const files = readdirSync("drizzle").filter((f) => /^\d{4}_.*\.sql$/.test(f)).sort();
for (const f of files) {
  if (done.has(f)) continue;
  const statements = readFileSync(`drizzle/${f}`, "utf8").split("--> statement-breakpoint").map((s) => s.trim()).filter(Boolean);
  await client.query("BEGIN");
  try {
    for (const st of statements) await client.query(st);
    await client.query("INSERT INTO _migrations (name) VALUES ($1)", [f]);
    await client.query("COMMIT");
    console.log("applied", f);
  } catch (e) {
    await client.query("ROLLBACK");
    console.error("failed", f, e.message);
    process.exit(1);
  }
}

if (process.argv.includes("--seed")) {
  await client.query(readFileSync("drizzle/seed_demo.sql", "utf8"));
  const { rows } = await client.query("SELECT sinna_seed_demo() AS id");
  console.log("demo clinic", rows[0].id);
}
await client.end();
