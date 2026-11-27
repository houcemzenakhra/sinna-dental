import { chromium } from "playwright-core";
const base = process.env.BASE ?? "http://localhost:3000";
const b = await chromium.launch({ executablePath: process.env.CHROME ?? "/usr/bin/google-chrome", args: ["--no-sandbox"] });
const p = await (await b.newContext({ viewport: { width: 1440, height: 950 } })).newPage();
const errs = []; p.on("pageerror", (e) => errs.push(e.message));
const toast = async () => { const t = p.locator(".glass-strong.pointer-events-auto").last(); await t.waitFor({ timeout: 15000 }); return (await t.textContent()).trim(); };
await p.goto(base + "/login"); await p.fill("#email", "titulaire@sinna.dz"); await p.fill("#password", "Sinna2026!");
await Promise.all([p.waitForURL(/\/app/), p.click("form button.btn-primary")]);
// create patient
await p.goto(base + "/app/patients/new");
await p.fill("input[name=lastName]", "Testeur"); await p.fill("input[name=firstName]", "Yanis");
await p.fill("input[name=phone]", "0555123456"); await p.fill("input[name=allergies]", "Pénicilline");
await p.check("input[name=consent]");
await Promise.all([p.waitForURL(/\/app\/patients\/[0-9a-f-]{36}/, { timeout: 20000 }), p.click("text=Créer le dossier")]);
console.log("1 patient created:", p.url().split("/").pop());
// odontogram
await p.getByRole("button", { name: "Schéma dentaire" }).click();
await p.getByRole("button", { name: "Dent 36" }).click();
await p.getByRole("button", { name: "O", exact: true }).click(); await p.getByRole("button", { name: "D", exact: true }).click();
await p.getByRole("button", { name: "Ajouter au schéma" }).click(); console.log("2 chart:", await toast());
// act done
await p.waitForTimeout(800);
await p.getByRole("button", { name: "Soins & plans" }).click();
await p.getByRole("button", { name: "Acte réalisé" }).click();
await p.getByPlaceholder("Rechercher un acte").fill("composite 2");
await p.getByRole("button", { name: /Composite 2 faces/ }).click();
await p.fill("input[name=tooth]", "36");
await p.getByRole("button", { name: "Enregistrer l'acte" }).click(); console.log("3 act:", await toast());
// payment
await p.waitForTimeout(800);
await p.getByRole("button", { name: "Paiements" }).click();
await p.getByRole("button", { name: "Encaisser un paiement" }).click();
await p.fill("input[name=amount]", "3000");
await p.getByRole("button", { name: "Valider l'encaissement" }).click(); console.log("4 pay:", await toast());
await p.waitForTimeout(1200);
await p.screenshot({ path: "/tmp/flow-pay.png" });
// appointment
await p.goto(base + "/app/agenda?new=1", { waitUntil: "networkidle" });
await p.getByPlaceholder("Nom ou téléphone…").fill("Testeur");
await p.getByRole("button", { name: /TESTEUR Yanis/ }).click();
await p.fill("input[name=time]", "07:00");
await p.getByRole("button", { name: "Planifier" }).click(); console.log("5 appt:", await toast());
console.log("errors:", errs);
await b.close();
