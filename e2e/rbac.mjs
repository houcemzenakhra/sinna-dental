// Checks the page-level access matrix for every role against the expected one; exits 1 on any difference.
import { chromium } from "playwright-core";
const base = process.env.BASE ?? "http://localhost:3000";
const pages = ["/app", "/app/agenda", "/app/huddle", "/app/booking", "/app/patients", "/app/patients/new", "/app/patients/import", "/app/reminders", "/app/finance",
  "/app/lab", "/app/inventory", "/app/reports", "/app/retro", "/app/settings", "/app/billing", "/app/account"];
const deny = {
  "titulaire@sinna.dz": [],
  "dentiste@sinna.dz": ["/app/reports", "/app/settings", "/app/billing"],
  "assistante@sinna.dz": ["/app/reports", "/app/retro", "/app/settings", "/app/billing"],
  "comptable@sinna.dz": ["/app/agenda", "/app/huddle", "/app/booking", "/app/patients/new", "/app/patients/import", "/app/reminders", "/app/settings", "/app/billing"],
};
const b = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
let failures = 0;
{ const p = await (await b.newContext()).newPage(); await p.goto(base + "/app/patients");
  if (!p.url().endsWith("/login")) { failures++; console.error("anonymous user not sent to /login"); } }
for (const [email, denied] of Object.entries(deny)) {
  const ctx = await b.newContext(); const p = await ctx.newPage();
  await p.goto(base + "/login"); await p.fill("#email", email); await p.fill("#password", "Sinna2026!");
  await Promise.all([p.waitForURL(/\/app/), p.click("form button.btn-primary")]);
  const row = [];
  for (const path of pages) {
    await p.goto(base + path, { waitUntil: "networkidle" });
    const forbidden = p.url().includes("/forbidden") || (await p.getByText("Accès réservé").count()) > 0;
    const expected = denied.includes(path);
    if (forbidden !== expected) { failures++; console.error(`${email} ${path}: expected ${expected ? "denied" : "allowed"}`); }
    row.push(`${path.replace("/app", "") || "/"}${forbidden ? "✗" : "✓"}`);
  }
  console.log(email.padEnd(22), row.join(" "));
  await ctx.close();
}
{ const p = await (await b.newContext()).newPage();
  for (let i = 0; i < 6; i++) {
    await p.goto(base + "/login"); await p.fill("#email", "comptable@sinna.dz"); await p.fill("#password", "bad-" + i);
    await p.click("form button.btn-primary"); await p.waitForTimeout(2500);
  }
  const msg = await p.locator("form [role=alert]").textContent();
  if (!/verrouill|Trop/i.test(msg ?? "")) { failures++; console.error("no lockout after 6 failures:", msg); } else console.log("lockout ok:", msg);
}
await b.close();
if (failures) { console.error(`${failures} RBAC failure(s)`); process.exit(1); }
console.log("RBAC matrix ok");
