// End-to-end check of the pilot features: signup → onboarding → 2FA → login with code → import → imaging.
import { chromium } from "playwright-core";
import { TOTP, Secret } from "otpauth";
import { writeFileSync } from "node:fs";
const base = process.env.BASE ?? "http://localhost:3000";
const b = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const ctx = await b.newContext({ viewport: { width: 1440, height: 950 } });
const p = await ctx.newPage();
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
const toast = async () => { const t = p.locator(".glass-strong.pointer-events-auto").last(); await t.waitFor({ timeout: 20000 }); return (await t.textContent()).trim(); };
const ok = (c, m) => { if (!c) { console.error("FAIL", m, errs); process.exit(1); } console.log("ok", m); };

const email = `e2e+${Date.now()}@cabinet.dz`;
await p.goto(base + "/signup");
await p.fill("#clinic", "Cabinet E2E"); await p.fill("#city", "Oran"); await p.fill("#phone", "0550 11 22 33");
await p.fill("#name", "Dr Test E2E"); await p.fill("#email", email); await p.fill("#password", "Pilote2026x");
await p.check("input[name=terms]");
await Promise.all([p.waitForURL(/\/app\/welcome/, { timeout: 30000 }), p.click("button.btn-primary")]);
ok(await p.getByText("Bienvenue sur Sinna").isVisible(), "signup → welcome checklist");

// 2FA enrollment
await p.goto(base + "/app/account");
await p.getByRole("button", { name: /Activer la double authentification/ }).click();
const secret = (await p.locator("p.font-mono").first().textContent()).trim();
const totp = () => new TOTP({ secret: Secret.fromBase32(secret), digits: 6, period: 30 }).generate();
await p.fill("input[placeholder='000000']", totp());
await p.getByRole("button", { name: "Activer", exact: true }).click();
await p.getByText("Double authentification activée").first().waitFor({ timeout: 20000 }); ok(true, "2FA enabled");

// logout + login with code
await ctx.clearCookies();
await p.goto(base + "/login");
await p.fill("#email", email); await p.fill("#password", "Pilote2026x");
await Promise.all([p.waitForURL(/\/login\/2fa/), p.click("form button.btn-primary")]);
await p.fill("input[name=code]", "000000"); await p.click("button.btn-primary");
await p.getByText("Code incorrect").waitFor({ timeout: 15000 }); ok(true, "wrong code refused");
await p.fill("input[name=code]", totp());
await Promise.all([p.waitForURL(/\/app$/, { timeout: 20000 }), p.click("button.btn-primary")]);
ok(true, "login with TOTP code");

// import
const csv = "Nom;Prénom;Sexe;Date de naissance;Téléphone;Commune\r\nBENALI;amina;F;14/03/1988;+213 550 12 34 56;Oran\r\nHADJ;Karim;M;1975-11-02;0661987654;Es Senia\r\n;Sans;F;;;\r\n";
writeFileSync("/tmp/e2e-import.csv", csv);
await p.goto(base + "/app/patients/import");
await p.setInputFiles("input[type=file]", "/tmp/e2e-import.csv");
await p.getByText("2 prêtes").waitFor();
await p.getByRole("button", { name: /Importer 2 patients/ }).click();
await p.getByText("2 patients importés").first().waitFor({ timeout: 20000 });
ok(true, "CSV import of 2 patients (1 invalid row skipped)");
// re-import → duplicates
await p.getByRole("button", { name: "Importer un autre fichier" }).click();
await p.setInputFiles("input[type=file]", "/tmp/e2e-import.csv");
await p.getByRole("button", { name: /Importer 2 patients/ }).click();
await p.getByText(/existent déjà/).first().waitFor({ timeout: 20000 }); ok(true, "re-import detects duplicates");

// imaging upload
await p.goto(base + "/app/patients?q=BENALI");
await Promise.all([p.waitForURL(/\/app\/patients\/[0-9a-f-]{36}/), p.locator("tbody a[href^=\"/app/patients/\"]").first().click()]);
await p.getByRole("button", { name: "Imagerie" }).click();
const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
writeFileSync("/tmp/e2e-xray.png", png);
writeFileSync("/tmp/e2e-fake.png", Buffer.from("<script>alert(1)</script> not an image at all"));
await p.setInputFiles("input[name=file]", ["/tmp/e2e-xray.png", "/tmp/e2e-fake.png"]);
await p.selectOption("select[name=kind]", "xray"); await p.fill("input[name=tooth]", "36"); await p.fill("input[name=note]", "Rétro 36");
await p.getByRole("button", { name: "Ajouter" }).click();
await p.getByText("Dent 36").first().waitFor({ timeout: 20000 });
ok(await p.getByText(/Format non accepté/).first().isVisible().catch(() => false), "fake image rejected by magic bytes");
ok(true, "X-ray uploaded and tagged on tooth 36");

console.log(errs.length ? `page errors: ${errs.join(" | ")}` : "no page errors");
await b.close();
