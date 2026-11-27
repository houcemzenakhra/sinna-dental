# Deploying Sinna in Algeria

Sinna runs in two ways. Pick per customer.

| | Cloud (Vercel + Neon, EU) | Self-hosted (Docker) |
|---|---|---|
| Where data lives | Frankfurt (eu-central-1) | Algerian data centre (e.g. ICOSNET, Djezzy Cloud, Algérie Télécom Data Center) or a server in the clinic |
| Best for | Demo, trial, clinics without data-residency constraints | Clinics or groups that want data in Algeria, unstable internet (LAN install) |
| Ops effort | None | A small VPS and this runbook |
| Already live | https://sinna-dental.vercel.app | `docker compose up -d` |

> Health data transferred outside Algeria needs the ANPDP's authorisation (law 18-07, art. 44). For paying clinics, prefer the self-hosted option in an Algerian data centre unless that authorisation is obtained. See `compliance-anpdp.md`.

## Self-hosted install (about 20 minutes)

**Server:** Ubuntu 22.04/24.04, 2 vCPU, 4 GB RAM, 40 GB SSD for up to ~10 clinics (attachments live in the database; budget 1 GB per clinic per year of X-rays). Open ports 80 and 443 only.

1. Install Docker: `curl -fsSL https://get.docker.com | sh`
2. Point a DNS A record (e.g. `app.moncabinet.dz`) at the server.
3. Get the code: `git clone <repo> sinna && cd sinna`
4. Configure: `cp .env.production.example .env` and fill in at least `DOMAIN`, `APP_URL`, `POSTGRES_PASSWORD`, `AUTH_SECRET`, `CRON_SECRET` (`openssl rand -base64 32` for each secret), and `BACKUP_PASSPHRASE`.
5. Start: `docker compose up -d --build`. The app container applies database migrations on start. Caddy obtains a Let's Encrypt certificate automatically.
6. Check: `curl https://app.moncabinet.dz/api/health` → `{"ok":true,"db":"up"}`.
7. Open `/signup` and create the clinic, then set `SIGNUP_ENABLED=false` in `.env` and `docker compose up -d` if the install serves a single clinic.

### Services in the compose stack

- `db`: PostgreSQL 17, data in the `pgdata` volume, on an internal-only network.
- `app`: the Next.js server (non-root user, health-checked).
- `caddy`: HTTPS reverse proxy with automatic certificates, 6 MB request cap.
- `cron`: calls `/api/cron/reminders` daily at 17:00 UTC (18:00 Algiers).
- `backup`: `pg_dump` at 01:00 UTC every night into `./backups`, AES-256 encrypted when `BACKUP_PASSPHRASE` is set, kept `BACKUP_KEEP_DAYS` days (default 14).

### Backups

- Copy `./backups` off the server every day (e.g. `rclone` to another provider, or an external disk at the clinic). A backup on the same disk is not a backup.
- Restore test, once a month:
  ```bash
  openssl enc -d -aes-256-cbc -pbkdf2 -pass env:BACKUP_PASSPHRASE -in backups/sinna-YYYYMMDD-0100.dump.enc -out /tmp/r.dump
  docker compose exec -T db createdb -U sinna sinna_restore
  docker compose exec -T db pg_restore -U sinna -d sinna_restore < /tmp/r.dump
  ```

### Updates

```bash
git pull && docker compose up -d --build   # migrations run automatically
```

### Clinic LAN install (no reliable internet)

Same stack on a small PC in the clinic (Intel N100 / 8 GB is enough). Use a local hostname and Caddy's internal CA (`tls internal` in the Caddyfile) or a public domain with DNS validation. Keep the nightly backup copied to a USB disk and, when the connection allows, to a remote location.

## Cloud deployment (current demo)

- Vercel project `sinna-dental`, region `fra1`; Neon Postgres `eu-central-1`.
- Environment: `DATABASE_URL`, `AUTH_SECRET`, `CRON_SECRET`, `APP_URL`, `DEMO_MODE` (+ optional `RESEND_API_KEY`, `MAIL_FROM`, `CHARGILY_SECRET_KEY`, `CHARGILY_MODE`, `SMS_*`, `BILLING_*`).
- Crons (`vercel.json`): demo reset 04:00 UTC, reminders 17:00 UTC.
- Migrations: `DATABASE_URL=… node scripts/migrate.mjs` from a trusted machine.

## Environment variables

See `.env.production.example`; every variable is commented there.

## Operator tasks

- Activate a CCP/bank transfer: `docker compose exec app node scripts/activate-invoice.mjs <invoice-id>` (invoice id from the clinic's billing page or the `invoices` table).
- Create the demo data on a fresh database: `node scripts/migrate.mjs --seed` (never on production with real clinics).
