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
