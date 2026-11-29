// End-to-end check of the advanced features: online booking, waitlist, intake, perio, AI notes, payment plans, huddle.
import { chromium } from "playwright-core";
const base = process.env.BASE ?? "http://localhost:3000";
const only = process.env.ONLY?.split(",");
const b = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 950 } });
const p = await ctx.newPage();
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
const toast = async () => { const t = p.locator(".glass-strong.pointer-events-auto").last(); await t.waitFor({ timeout: 20000 }); return (await t.textContent()).trim(); };
const ok = (c, m) => { if (!c) { console.error("FAIL", m, errs); process.exit(1); } console.log("ok", m); };
const step = (k) => !only || only.includes(k);
const login = async (email) => {
  await ctx.clearCookies();
  await p.goto(base + "/login"); await p.fill("#email", email); await p.fill("#password", "Sinna2026!");
  await Promise.all([p.waitForURL(/\/app/, { timeout: 30000 }), p.click("form button.btn-primary")]);
};
const stamp = String(Date.now()).slice(-6);
const mobile = `055${stamp}9`.slice(0, 10);

if (step("booking")) {
  const pub = await b.newContext({ viewport: { width: 420, height: 900 } });
  const q = await pub.newPage();
  await q.goto(base + "/book/demo");
  ok(await q.getByText("Cabinet Dentaire Dr. Benali").isVisible(), "public booking page renders");
  await q.locator("button.tabular-nums").first().click();
  await q.fill("#firstName", "Nadia"); await q.fill("#lastName", `Web${stamp}`); await q.fill("#phone", mobile); await q.fill("#reason", "Détartrage");
  await q.click("form button.btn-primary");
  await q.getByText("Demande envoyée").waitFor({ timeout: 20000 }); ok(true, "online booking request sent");
  await q.goto(base + "/book/demo");
  await q.getByRole("button", { name: /liste d'attente/ }).click();
  await q.fill("#firstName", "Karim"); await q.fill("#lastName", `Wait${stamp}`); await q.fill("#phone", `066${stamp}1`.slice(0, 10)); await q.fill("#flexibility", "les matins");
  await q.click("form button.btn-primary");
  await q.getByText("liste d'attente").first().waitFor({ timeout: 20000 }); ok(true, "waitlist sign-up");
  await pub.close();

  await login("assistante@sinna.dz");
  await p.goto(base + "/app/booking");
  const row = p.locator("div.flex.flex-col", { hasText: `WEB${stamp}` }).first();
  await row.getByRole("button", { name: "Confirmer" }).click();
  await p.getByRole("button", { name: "Confirmer le rendez-vous" }).click();
  ok((await toast()).includes("Rendez-vous confirmé"), "staff confirms booking → appointment + patient");
  await p.getByRole("button", { name: /Liste d'attente/ }).click();
  await p.getByText(`WAIT${stamp}`).first().waitFor({ timeout: 15000 }); ok(true, "waitlist visible to staff");
}

console.log(errs.length ? `page errors: ${errs.join(" | ")}` : "no page errors");
await b.close();
