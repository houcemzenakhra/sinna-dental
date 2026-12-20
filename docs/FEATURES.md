# Sinna: feature documentation

Dental practice management for Algerian clinics. French interface, patient documents in French or Arabic, prices in DA, Saturday-to-Thursday week, Algiers time (UTC+1, no DST).

Live demo: https://sinna-dental.vercel.app · demo accounts `titulaire@`, `dentiste@`, `assistante@`, `comptable@sinna.dz`, password `Sinna2026!` (reset every night).

Contents: [Roles](#roles-and-permissions) · [Account & security](#account-and-security) · [Sign-up & onboarding](#sign-up-and-onboarding) · [Dashboard](#dashboard) · [Agenda & waiting room](#agenda-and-waiting-room) · [Patients](#patients) · [Imaging](#imaging) · [Import](#patient-import) · [Treatment & chart](#dental-chart-treatments-and-plans) · [Prescriptions & documents](#prescriptions-and-printed-documents) · [Finance](#finance) · [Rétrocessions](#rétrocessions) · [Reminders](#reminders-and-recalls) · [Lab & stock](#lab-and-stock) · [Reports](#reports) · [Settings](#settings) · [Billing](#subscription-and-billing) · [API](#api) · [Operations](#operations) · [Tests](#tests-and-ci)

---

## Roles and permissions

Four roles. The permission matrix (`src/lib/auth/rbac.ts`) is checked on the server for every page and every action; hiding a button is only cosmetic.

| Permission | Titulaire (owner) | Dentiste | Assistante | Comptable |
|---|:-:|:-:|:-:|:-:|
| Dashboard | ✓ | ✓ | ✓ | ✓ |
| Patients: read / create & edit | ✓ / ✓ | ✓ / ✓ | ✓ / ✓ | ✓ / – |
| Medical history (allergies, conditions…) | ✓ | ✓ | ✓ | – |
| Dental chart & treatments: read / write | ✓ / ✓ | ✓ / ✓ | ✓ / – | – |
| Imaging upload | ✓ | ✓ | ✓ | – |
| Agenda, waiting room, reminders | ✓ | ✓ | ✓ | – |
| Prescriptions | ✓ | ✓ | – | – |
| Payments: read / take | ✓ | ✓ | ✓ | ✓ |
| Expenses | ✓ | – | – | ✓ |
| Lab orders | ✓ | ✓ | ✓ | read |
| Stock: read / manage | ✓ | read | ✓ | read |
| Reports & revenue | ✓ | – | – | ✓ |
| Rétrocessions | all | own only | – | all |
| Online booking inbox & waitlist | ✓ | ✓ | ✓ | – |
| Morning huddle | ✓ | ✓ | ✓ | – |
| Perio chart & clinical notes: write | ✓ | ✓ | – | – |
| AI assistant (if the clinic enables it) | ✓ | ✓ | – | – |
| Payment plans | ✓ | ✓ | ✓ | ✓ |
| Settings, users, audit log, billing | ✓ | – | – | – |

Every query is filtered by the user's clinic, so one clinic can never see another's data.

## Account and security

**Login** (`/login`): e-mail + password. 5 wrong passwords lock the account for 15 minutes; more than 20 failures from one IP in 15 minutes blocks that IP. Unknown e-mails take the same time to answer as known ones.

**Sessions**: random 256-bit token in an httpOnly, SameSite=Lax cookie, 12-hour lifetime; only its SHA-256 is stored. **Mon compte** lists active devices; any can be disconnected.

**Password rules**: 10+ characters with a letter and a digit. Changing it disconnects other devices.

**Forgot password** (`/forgot` → e-mail → `/reset`): single-use link valid 30 minutes; all sessions are closed after a reset. The form gives the same answer whether or not the e-mail exists, and is limited to 5 requests per hour per IP. Needs `RESEND_API_KEY` to actually send e-mails.

**Two-factor authentication (2FA)**: in **Mon compte**, scan the QR code with Google Authenticator, Microsoft Authenticator or Aegis and confirm a code. From then on, login asks for a 6-digit code (5 attempts per 10 minutes). If a phone is lost, the owner can remove a member's 2FA in **Paramètres › Utilisateurs**.

**Audit log** (Paramètres › Journal): logins and failures, every patient-file view, every creation, change, payment, upload, import, reminder, billing event, with user, IP and time.

**HTTP hardening**: CSP, HSTS (2 years, preload), X-Frame-Options DENY, no-store on private pages, strict referrer and permissions policies.

## Sign-up and onboarding

**Self sign-up** (`/signup`): clinic name, city (wilaya list), mobile, owner's name, e-mail, password, acceptance of terms and privacy policy. Creates the clinic with a **30-day free trial**, the owner account and a **ready tariff of 22 common acts in DA**. Limited to 3 sign-ups per IP per day. `SIGNUP_ENABLED=false` closes it.

**Welcome checklist** (`/app/welcome`): six steps with live progress: clinic details, invite the team, check prices, import patients, first appointment, enable 2FA. A dashboard banner reminds the owner until they finish.

**Legal pages**: `/legal/terms` and `/legal/privacy`, written around law 18-07 (to have reviewed by a lawyer).

## Dashboard

Greeting, today's appointments (done, waiting, in chair), cash received today and this month, unpaid balances, new patients this month, revenue chart, next appointments, low-stock and late-lab alerts. Financial tiles only appear for roles with finance access.

## Morning huddle (`/app/huddle`)

A five-minute briefing before the first patient, built for the "huddle" practice that US practice-analytics tools popularised. For each of today's appointments it shows the time, practitioner and status, plus:

- **Medical alerts** (allergies, conditions, current medication) for roles with `medical.read`.
- **Questionnaire status:** signed, sent but not filled, or missing.
- **Accepted treatment still to do**, with its value (roles with `clinical.read`).
- **Outstanding balance and overdue installments** (roles with `finance.read`).
- "New patient" and "last visit" tags.

Below the list:

- **Accepted treatment not yet scheduled:** patients with accepted plans and no future appointment, sorted by value, with a one-tap WhatsApp nudge.
- **Case acceptance over 90 days**, by count and by value, with a tip to re-send plans that are still waiting.
- **Overdue installments** with a polite WhatsApp reminder.
- Top KPIs: appointments today, plus production and collections for the previous working day (on Saturday that means Thursday).

Accountants don't have agenda access, so they can't open the huddle.

## Online booking and waitlist (`/book/[slug]`, `/app/booking`)

**Public page.** The clinic turns it on in *RDV en ligne → Page publique* and picks a short address (`/book/dr-benali`), a slot length and a message for patients.

- Patients see the next 12 working days (Saturday to Thursday, lunch excluded) and free start times only. They never see other patients' names.
- A slot counts as free while fewer appointments overlap it than the clinic has active dentists. Unconfirmed online requests also hold their slot.
- The page is bilingual (FR/AR, right-to-left for Arabic) and asks for a valid Algerian mobile.
- Abuse protection: a honeypot field, and a limit of 3 requests per day per salted IP hash or phone number. The slot is checked again on the server.

**ASAP waitlist.** Patients can join it from the page, or reception can add them by hand.

**Staff inbox** (permission `booking.manage`: owner, dentist, assistant):

- "Confirmer" creates the appointment. It picks the first free practitioner and chair, finds the patient file by phone number or creates a new one, and logs the action.
- "Refuser" and "Contacté" mark the request.
- The waitlist shows cancelled slots in the next 7 days, so a slot can be offered to the first person in line in two taps.

## Digital medical questionnaire (`/intake/[token]`)

From the patient's file, "Envoyer le questionnaire" creates a single-use link, valid for 7 days and stored only as a SHA-256 hash. It is shown as a QR code for the waiting room and can be sent on WhatsApp in the patient's preferred language.

- **The form:** the patient answers yes/no medical questions and free-text fields, gives consent under law 18-07, signs with a finger on a canvas, and types their name. It works in FR and AR.
- **On submit:** the form is claimed atomically, so a double tap can't submit twice. The answers are merged into the file's allergies, conditions, medication and notes, without duplicates and always in French. Consent is time-stamped.
- **In the file:** the signed form can be viewed and printed. Red flags (anticoagulants, bleeding disorders, heart disease, pregnancy, penicillin or anaesthetic allergy, bisphosphonates, diabetes) are highlighted.

## Periodontal chart (Parodontologie tab)

The chart records 6 sites per tooth (3 buccal and 3 palatal/lingual) for 32 teeth, covering pocket depth, bleeding on probing, recession, mobility and missing teeth.

- **Keyboard entry, Florida-probe style:** digits fill the current site and move on (buccal, then lingual, then the next tooth, skipping missing teeth). `B` toggles bleeding; right-click also toggles bleeding.
- **Voice dictation in French** through the browser's Web Speech API, for example « dent 16, 3 2 4, saignement, palatin 2 2 3, mobilité 1, dent 17 absente ». Sinna only receives the recognised text.
- **Indices:** mean depth, sites ≥ 4 mm and ≥ 6 mm, and BOP %. Any exam can be compared with an earlier one: per-site dots show improvement or worsening, and the KPIs show the change.
- Input is sanitised on the server. Saving needs `clinical.write`.

## AI clinical notes and patient explanations

- **Notes cliniques tab:** dictate or type the consultation, then click "Structurer en SOAP". The draft fills Subjective, Objective, Assessment and Plan for the dentist to edit and save. Notes drafted with AI are labelled.
- **"Expliquer au patient"** on a treatment plan writes a plain-language explanation in French or Arabic from the plan's own acts and prices, ready to print or send on WhatsApp.
- **Safety:**
  - Names, phone numbers, e-mails and dates of birth are removed before the text leaves the server.
  - The prompts forbid adding anything that isn't in the input. Everything is a draft and there is no diagnosis.
  - Usage is capped at 150 calls per clinic per day and audited (`ai.*`).
- **Provider:** Vercel AI Gateway, model `anthropic/claude-haiku-5.5` by default (override with `AI_MODEL`). Authentication uses the deployment's OIDC token on Vercel, or `AI_GATEWAY_API_KEY` elsewhere.
- **Turning it on:** the owner enables it in *Paramètres → Cabinet*; it is off by default for new clinics. Without a key, or when it is switched off, Sinna falls back to a keyword-based SOAP split and a standard explanation template.

## Payment plans (échéancier)

In the patient's Paiements tab, "Nouvel échéancier" splits an amount into an optional same-day deposit plus 1 to 36 installments, spaced every 1, 2 or 3 months.

- **The split:** amounts are rounded to 100 DA and the remainder goes on the last installment, so the schedule always adds up to the total. Month ends are clamped (for example 31 January to 28/29 February). A preview is shown before saving.
- **Cashing an installment** creates a numbered receipt (numbering is serialised per clinic). When the last installment is paid, the plan closes on its own. A cancelled plan keeps the payments already received.
- **Statuses:** paid, due (within 7 days), overdue and upcoming. Overdue amounts appear in the huddle.
- **Printable schedule** in FR/AR with signature lines: `/print/schedule/[id]`.

## Agenda and waiting room

- Day and week views per chair and dentist, opening hours from settings, Friday closed.
- Book with patient search, type, duration, chair, dentist; drag to move; status flow *booked → confirmed → arrived → in chair → done* (or no-show / cancelled).
- **Waiting room**: live board of arrived and in-chair patients with waiting time.

## Patients

- List with search by name, phone or file number; balances shown to finance roles; archive/restore.
- File: identity, contact, **preferred language for documents and SMS (FR/AR)**, blood group, allergies, conditions, medications (highlighted as alerts), notes, consent with timestamp.
- Tabs: Overview, Dental chart, **Imaging**, Treatments & plans, Payments, Prescriptions. Each tab appears only to roles allowed to see it.

## Imaging

Patient file › **Imagerie**.

- Upload several files at once: JPG, PNG, WebP or PDF, **4 MB max each**; tag type (X-ray, photo, document), **tooth (FDI)** and a note.
- Gallery with filters by type, thumbnails, full-screen viewer, download, delete.
- Security: file type checked from its first bytes (a renamed HTML/script is refused), names cleaned, files served only to logged-in users of the same clinic with clinical access, with a sandboxing Content-Security-Policy; PDFs are always downloaded, never rendered inline. Uploads and downloads are in the audit log.
- Storage: in PostgreSQL (simple backups). For heavy imaging volumes, moving to object storage is a later option.

## Patient import

Patients › **Importer** (`/app/patients/import`).

1. Choose an **.xlsx or .csv** file (Excel French exports with `;` and old Windows encodings are handled). The file is read in the browser.
2. Columns are matched automatically (Nom, Prénom, Nom complet, Sexe, Date de naissance, Téléphone, E-mail, Adresse, Commune, Allergies, Antécédents, Notes); adjust if needed.
3. Preview of the first rows; rows without a name are skipped.
4. Import up to **2,000 patients** per file. Phones are normalised (+213 → 0…), dates accept 14/03/1988, 1988-03-14 and Excel dates, names are cleaned (NOM in capitals).
5. **Duplicates are skipped** (same name and phone, or same name and birth date), so importing the same file twice is safe.

A **template CSV** is downloadable from the page.

## Dental chart, treatments and plans

- Interactive FDI odontogram (adult and child teeth), conditions per tooth and surface (caries, filling, crown, missing, root canal, implant, fracture, sealant).
- Record performed acts from the clinic's tariff, per tooth, per dentist.
- Treatment plans with status (proposed, accepted, refused, completed) and items; printable quote.

## Prescriptions and printed documents

- Prescriptions with drug, dosage and duration lines.
- Printable **receipt**, **prescription** and **quote**, A4, with clinic header and NIF.
- **French or Arabic**: documents open in the patient's preferred language; a switch on the page changes it. The Arabic version is right-to-left with the IBM Plex Sans Arabic font, Latin digits and amounts in د.ج. Drug names stay as written.

## Finance

- Take payments (cash, CIB/Edahabia card, CCP, BaridiMob, cheque, transfer) with numbered receipts.
- Balances per patient (billed acts minus payments) and a debtors list.
- Expenses by category (owner and accountant).

## Rétrocessions

Menu **Rétrocessions** (`/app/retro`). For associate or employed dentists paid a share of their fees.

- The owner sets each dentist's percentage in **Paramètres › Utilisateurs**.
- Per month: acts performed, fees, the part actually collected (pro-rated on each patient's payments), rate and amount due.
- Owner and accountant see everyone; a dentist sees only their own line. Printable.

## Reminders and recalls

Menu **Rappels & SMS** (`/app/reminders`).

- **Day-before reminders** are prepared every evening at 18:00 (Algiers) for booked/confirmed appointments with a mobile number (05/06/07), in the **patient's language**. Can also be prepared by hand.
- **With an SMS gateway** (`SMS_PROVIDER_URL`, `SMS_API_KEY`, `SMS_SENDER`) they are sent automatically; failures can be retried.
- **Without a gateway**, each reminder has a one-click **WhatsApp** button (wa.me) that opens the message ready to send from the clinic's phone, and marks it sent.
- **6-month recalls**: patients whose last visit is over 6 months old with nothing booked, with a WhatsApp recall message.
- **Templates** (owner): French and Arabic texts with `{prenom} {nom} {cabinet} {date} {heure} {tel}`; on/off switch.
- History of sent reminders. Each appointment is reminded at most once.

## Lab and stock

- Lab orders: lab, item, tooth, shade, due date, cost, status (to send, sent, received, fitted), late alerts.
- Stock: items, units, quantity, minimum, price, supplier, low-stock alerts.

## Reports

Owner and accountant: 12-month cash in vs expenses, profit, average basket per patient, no-show rate, plan acceptance, revenue by specialty and by dentist, most profitable acts.

## Settings

- Clinic: name, address, phone, e-mail, NIF, opening hours.
- Users: create, change role, reset password, disconnect, deactivate, remove 2FA, set rétrocession %.
- Tariff: add, edit, withdraw acts.
- Audit log with search.

## Subscription and billing

Menu **Abonnement** (owner only).

- Plans (DA, TTC): **Solo** 3,900/month, **Cabinet** 7,900/month, **Centre** 14,900/month; yearly = 10 months. Prices live in `src/lib/billing.ts`.
- **Pay online** with Edahabia or CIB via **Chargily Pay v2**: the owner is redirected to Chargily; on payment, a signed webhook (HMAC-SHA256) marks the invoice paid and extends the subscription (from the current end date if paying early). Replays and amount mismatches are rejected.
- **CCP/bank transfer**: the owner declares the transfer reference; the team is e-mailed (`BILLING_EMAIL`) and activates it with `scripts/activate-invoice.mjs`.
- Trial/expiry banner for the whole team from 7 days before the end.
- `BILLING_ENFORCE=true` makes an expired clinic **read-only** (data stays visible and exportable; billing stays reachable).

## API

Versioned REST API for the future mobile app and integrations: see [api.md](api.md). Personal bearer tokens from **Mon compte**, same permissions as the user.

## Operations

- Hosting options and runbook: [deploy-algeria.md](deploy-algeria.md) (Docker, PostgreSQL 17, HTTPS, nightly encrypted backups).
- Compliance: [compliance-anpdp.md](compliance-anpdp.md).
- Mobile/offline decision: [adr-001-offline-and-mobile.md](adr-001-offline-and-mobile.md).
- Health check: `GET /api/health`.
- Daily jobs: demo reset (demo only) and reminders, both protected by `CRON_SECRET`.
- Database migrations: `node scripts/migrate.mjs` (runs automatically in Docker).

## Tests and CI

- `npm test`: 49 unit tests (permission matrix, TOTP, upload checks, Chargily signature, import parsing, reminders, Algiers time, billing dates, documents).
- `e2e/rbac.mjs`: page access for all four roles and account lockout.
- `e2e/flow.mjs`: patient → chart → act → payment → appointment.
- `e2e/pilot.mjs`: sign-up → 2FA → login with code → CSV import and re-import → imaging upload with a fake file refused.
- GitHub Actions (`.github/workflows/ci.yml`): type check, unit tests, migrations + seed on PostgreSQL 17, production build, all e2e scripts, cron auth check, Docker image build.

## Wave 3 (December 2026)

- **No-show risk**: each appointment gets an explained risk score (history, lead time, Ramadan, weekday); one-click confirmation request from the agenda.
- **Sterilisation**: autoclave cycles, indicators, QR-labelled pouches, scan at the chair to link a pouch to a patient, recall list if a cycle fails. Print labels at `/print/steri`.
- **WhatsApp assistant**: answers in French, Arabic and darija, proposes free slots, creates booking requests and hands urgencies to the team ("Prendre la main"). Simulator available without a WhatsApp number. Webhook at `/api/whatsapp`.
- **Patient portal**: secure link (`/p/...`) for appointments, balance, installments, prescriptions and online payment of the next installment (Chargily).
- **Conventions**: agreed tariffs per organisation (CNAS, CASNOS, mutuals, companies), third-party share, monthly statement and claims printing (`/print/convention`, `/print/claim`).
- Migrations `0003`–`0007` add the tables for these features.

## Landing page (FR + AR) and data export

- `/` in French and `/ar` in Arabic (RTL), with hreflang alternates and SoftwareApplication JSON-LD whose prices come from `src/lib/billing.ts`.
- Sections: animated hero tour, "Made for Algeria" strip, 12 features (new ones flagged), three patient phone mockups, looping WhatsApp demo, role tabs, a day at the clinic, no-show calculator, comparison table, hygiene and security, switching in 3 steps, pricing with monthly/yearly toggle, pilot clinics programme, FAQ, final call to action, footer with legal links.
- Floating WhatsApp button and sales link appear only when `NEXT_PUBLIC_SALES_WHATSAPP` is set (digits, international format).
- `/legal/mentions` is a template with placeholders for the company's details.
- Owner-only CSV export (`/api/export/patients|treatments|payments`) from Paramètres, recorded in the audit log.

User guide (French, with screenshots): https://claude.ai/artifact/JvExaM9ujbiK17DxmDuawK
