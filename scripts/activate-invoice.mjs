// Operator script: confirms a CCP/bank transfer and extends the clinic's subscription.
// Usage: DATABASE_URL=... node scripts/activate-invoice.mjs <invoice-id>
import pg from "pg";
const id = process.argv[2];
if (!/^[0-9a-f-]{36}$/i.test(id ?? "")) { console.error("usage: node scripts/activate-invoice.mjs <invoice-id>"); process.exit(1); }
const url = process.env.DATABASE_URL;
const local = process.env.DATABASE_SSL === "false" || /@(localhost|127\.0\.0\.1|db)[:/]/.test(url ?? "");
const c = new pg.Client({ connectionString: url, ssl: local ? false : { rejectUnauthorized: true } });
await c.connect();
await c.query("BEGIN");
const { rows: [inv] } = await c.query("SELECT * FROM invoices WHERE id = $1 FOR UPDATE", [id]);
if (!inv) { console.error("invoice not found"); process.exit(1); }
if (inv.status === "paid") { console.log("already paid"); process.exit(0); }
const step = inv.period === "yearly" ? "1 year" : "1 month";
await c.query("UPDATE invoices SET status = 'paid', paid_at = now() WHERE id = $1", [id]);
const { rows: [cl] } = await c.query(
  `UPDATE clinics SET plan = $2, paid_until = GREATEST(COALESCE(paid_until, now()), now()) + $3::interval WHERE id = $1 RETURNING name, paid_until`,
  [inv.clinic_id, inv.plan, step]);
await c.query("INSERT INTO audit_logs (clinic_id, action, details, ip) VALUES ($1, 'billing.paid', $2, 'operator')", [inv.clinic_id, `virement ${inv.amount} DA`]);
await c.query("COMMIT");
console.log(`${cl.name}: ${inv.plan} paid until ${cl.paid_until.toISOString()}`);
await c.end();
