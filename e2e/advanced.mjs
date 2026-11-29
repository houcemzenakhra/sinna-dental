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

let patientUrl = process.env.PATIENT;
if (step("intake")) {
  await login("titulaire@sinna.dz");
  await p.goto(base + "/app/patients");
  await p.locator("a[href^='/app/patients/']").filter({ hasNotText: /Nouveau|Importer/ }).first().click();
  await p.waitForURL(/\/app\/patients\/[0-9a-f-]{36}/); patientUrl = p.url();
  await p.getByRole("button", { name: "Envoyer le questionnaire" }).click();
  const url = (await p.locator("p.font-mono").first().textContent()).trim();
  ok(url.includes("/intake/"), "intake link generated");
  const pub = await b.newContext({ viewport: { width: 400, height: 860 }, hasTouch: false });
  const q = await pub.newPage();
  await q.goto(url.replace(/^https?:\/\/[^/]+/, base));
  await q.getByRole("radio", { name: "Oui" }).first().waitFor();
  const radios = q.locator("[role=radiogroup]");
  await radios.nth(0).getByRole("radio", { name: "Oui" }).click(); // diabetes
  await radios.nth(9).getByRole("radio", { name: "Oui" }).click(); // anticoagulant
  await q.fill("#medications", "Kardégic 75");
  await q.check("input[type=checkbox]");
  const box = await q.locator("canvas").boundingBox();
  await q.mouse.move(box.x + 30, box.y + 60); await q.mouse.down();
  for (let i = 1; i < 12; i++) await q.mouse.move(box.x + 30 + i * 20, box.y + 60 + (i % 2 ? 30 : -20));
  await q.mouse.up();
  await q.fill("#signedName", "Patient Test");
  await q.click("form button.btn-primary");
  await q.getByText("Merci !").waitFor({ timeout: 20000 }); ok(true, "patient filled and signed on phone");
  await q.reload(); await q.getByText("expiré").first().waitFor(); ok(true, "link is single-use");
  await pub.close();
  await p.reload();
  await p.getByText("Anticoagulant / antiagrégant").first().waitFor({ timeout: 15000 }); ok(true, "red flags shown in dossier");
}

if (step("perio")) {
  if (!patientUrl) { await login("dentiste@sinna.dz"); await p.goto(base + "/app/patients"); await p.locator("a[href^='/app/patients/']").filter({ hasNotText: /Nouveau|Importer/ }).first().click(); await p.waitForURL(/[0-9a-f-]{36}/); patientUrl = p.url(); }
  else { await login("dentiste@sinna.dz"); await p.goto(patientUrl); }
  await p.getByRole("button", { name: "Parodontologie" }).click();
  const nb = p.getByRole("button", { name: "Nouveau bilan" });
  if (await nb.isVisible()) await nb.click();
  await p.locator("button[title^='18 vestibulaire site 1']").click();
  await p.keyboard.type("324");
  await p.keyboard.press("b");
  await p.keyboard.type("435");
  ok((await p.locator("button[title^='18 palatin/lingual site 3']").textContent()).startsWith("5"), "keyboard entry fills sites in order");
  await p.getByRole("button", { name: "Enregistrer" }).click();
  ok((await toast()).includes("Bilan parodontal enregistré"), "perio chart saved");
  await p.getByText("Profondeur moyenne").first().waitFor();
  ok(await p.getByText("3.5 mm").first().isVisible(), "stats computed (mean 3.5 mm)");
}

if (step("notes")) {
  await login("dentiste@sinna.dz");
  await p.goto(patientUrl ?? base + "/app/patients");
  if (!patientUrl) { await p.locator("a[href^='/app/patients/']").filter({ hasNotText: /Nouveau|Importer/ }).first().click(); await p.waitForURL(/[0-9a-f-]{36}/); patientUrl = p.url(); }
  await p.getByRole("button", { name: "Notes cliniques" }).click();
  await p.locator("textarea").first().fill("Douleur au froid sur 36 depuis 3 jours. On note une carie distale profonde, test au froid positif. Diagnostic : pulpite réversible. Plan : obturation composite.");
  await p.getByRole("button", { name: "Structurer en SOAP" }).click();
  await toast();
  ok((await p.locator("textarea").nth(3).inputValue()).includes("pulpite"), "dictation structured into SOAP");
  await p.getByRole("button", { name: "Enregistrer la note" }).click();
  await p.getByText("Note clinique enregistrée").first().waitFor({ timeout: 20000 }); ok(true, "clinical note saved");
  await p.getByRole("button", { name: "Soins & plans" }).click();
  const ex = p.getByRole("button", { name: "Expliquer au patient" }).first();
  if (await ex.waitFor({ timeout: 5000 }).then(() => true, () => false)) {
    await ex.click();
    await p.locator("[role=dialog] textarea, .fixed textarea").first().waitFor({ timeout: 30000 });
    ok((await p.locator(".fixed textarea").first().inputValue()).length > 20, "patient explanation drafted");
    await p.keyboard.press("Escape");
  } else console.log("skip explain (no plan on this patient)");
}

if (step("plans")) {
  await login("assistante@sinna.dz");
  await p.goto(patientUrl ?? base + "/app/patients/03293644-3cc0-4e34-86ba-e25fdcacee54");
  await p.getByRole("button", { name: "Paiements" }).click();
  await p.getByRole("button", { name: "Nouvel échéancier" }).click();
  const m = p.locator(".fixed form");
  await m.locator("input[type=number]").nth(0).fill("60000");
  await m.locator("input[type=number]").nth(1).fill("15000");
  await m.locator("input[type=number]").nth(2).fill("3");
  await m.getByText("15 000").first().waitFor();
  await m.getByRole("button", { name: "Créer l'échéancier" }).click();
  await p.getByText("Échéancier créé : 4 échéances").first().waitFor({ timeout: 20000 }); ok(true, "payment plan created (deposit + 3)");
  await p.getByRole("button", { name: "À encaisser" }).first().click();
  await p.locator(".fixed").getByRole("button", { name: /Espèces/ }).click();
  await p.getByText(/encaissés · reçu n°/).first().waitFor({ timeout: 20000 }); ok(true, "installment cashed with a receipt");
}

if (step("huddle")) {
  await login("titulaire@sinna.dz");
  await p.goto(base + "/app/huddle");
  await p.getByText("Patients du jour").waitFor(); ok(true, "huddle renders for owner");
  ok(await p.getByText("Soins acceptés non planifiés").isVisible(), "unscheduled treatment pipeline shown");
  ok(await p.getByText("Acceptation des plans de traitement").isVisible(), "case acceptance shown");
  await login("comptable@sinna.dz");
  await p.goto(base + "/app/huddle"); await p.waitForLoadState("networkidle");
  ok(await p.getByText("Accès réservé").isVisible(), "accountant has no agenda → huddle forbidden");
  await p.goto(base + "/app/booking"); await p.waitForLoadState("networkidle");
  ok(await p.getByText("Accès réservé").isVisible(), "accountant cannot open booking inbox");
}

console.log(errs.length ? `page errors: ${errs.join(" | ")}` : "no page errors");
await b.close();
