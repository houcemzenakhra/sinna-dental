# Sinna — dental practice management for Algeria

Web app for private dental cabinets: agenda, waiting room, patient files with an FDI odontogram, treatment plans and quotes, payments and unpaid balances, prescriptions, lab orders, stock, reports, users and roles.

## Stack

Next.js 15 (App Router, server actions) · TypeScript · Tailwind CSS · Framer Motion · Recharts · Drizzle ORM · PostgreSQL.

## Design

| Role | Colour | Why |
| --- | --- | --- |
| Main | Teal `#0a8379` | Clinical calm, hygiene, trust |
| Accent | Coral `#ff7a6b` | Healthy gums; calls to action and alerts |
| Enhancer | Mint `#2aeccf` | Freshness; glows, focus rings, highlights |

Glass surfaces (`.glass`, `.glass-strong`) are used for floating panels, modals and the sidebar; dense data stays on solid cards for legibility.

## Roles

| | Owner | Dentist | Assistant | Accountant |
| --- | :-: | :-: | :-: | :-: |
| Agenda, waiting room | ✓ | ✓ | ✓ | |
| Patients (identity) | ✓ | ✓ | ✓ | read |
| Medical history | ✓ | ✓ | ✓ | |
| Odontogram, treatments | ✓ | ✓ | read | |
| Prescriptions | ✓ | ✓ | | |
| Payments, balances | ✓ | ✓ | ✓ | ✓ |
| Expenses | ✓ | | | ✓ |
| Reports | ✓ | | | ✓ |
| Settings, users, audit log | ✓ | | | |

The matrix lives in `src/lib/auth/rbac.ts`. Every page calls `requirePage()` and every server action calls `requirePermission()`; hiding UI is never the only barrier. Every query is scoped by the user's `clinic_id`.

## Security

- Passwords: bcrypt (cost 12), 10+ chars with letters and digits.
- Sessions: random 256-bit token in an httpOnly, SameSite=Lax, Secure cookie; only its SHA-256 is stored; 12 h expiry; revocable per device; revoked on password change, role change or deactivation.
- Brute force: account locked 15 min after 5 failures; 20 failures per IP per 15 min; dummy hash comparison against user enumeration.
- Headers: CSP, HSTS, X-Frame-Options DENY, nosniff, strict referrer, no-store on app pages.
- Audit log: logins, failures, record views, chart edits, payments, user changes.
- Input validated with Zod on the server.

## Run locally

```bash
cp .env.example .env.local   # set DATABASE_URL
npm install
psql "$DATABASE_URL" -f drizzle/0000_init.sql
psql "$DATABASE_URL" -f drizzle/seed_demo.sql -c "select sinna_seed_demo();"
npm run dev
```

Demo accounts (password `Sinna2026!`): `titulaire@`, `dentiste@`, `assistante@`, `comptable@sinna.dz`.

## Production note

The public demo runs on Vercel with Neon (Frankfurt) and fictional data only. Law 18-07 requires real patient data to stay in Algeria unless the ANPDP authorises a transfer: deploy to an Algerian host (Docker + PostgreSQL) for real cabinets and set `DEMO_MODE=false`.

## Documentation

- [Every feature](docs/FEATURES.md)
- [REST API v1](docs/api.md)
- [Deploying in Algeria (Docker) and on Vercel](docs/deploy-algeria.md)
- [Law 18-07 / ANPDP checklist](docs/compliance-anpdp.md)
- [ADR 001: offline and the Flutter app](docs/adr-001-offline-and-mobile.md)
- [Validation kit: interviews, outreach, pilot agreement](docs/validation-kit.md)

## Development

```bash
cp .env.example .env.local      # point DATABASE_URL at a local Postgres
npm install
npm run seed                    # migrations + demo clinic
npm run dev
npm test && npm run typecheck   # unit tests
node e2e/rbac.mjs               # e2e (needs Chrome and the dev server)
```
