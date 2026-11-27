# ADR 001: Offline use and a Flutter app

- Status: accepted for the pilot phase (revisit after 5 pilot clinics)
- Date: 27 November 2026

## Context

Algerian clinics often have unstable ADSL/4G, and some dentists asked about a phone app. Two directions were on the table before the pilot: build an offline-first desktop/mobile client now, or keep the web app as the single client and expose an API for later.

## Decision

1. **The web app stays the only client during the pilot.** It is already usable on tablets and phones, loads fast (about 150 kB of JavaScript per page), and the server keeps one source of truth, which matters for medical records and for the audit log.
2. **A versioned REST API (`/api/v1`) ships now**, authenticated with personal bearer tokens that carry exactly the user's role (same RBAC matrix as the web). It covers what a mobile app needs first: `me`, patient search and file, day agenda, and moving an appointment through the waiting-room statuses.
3. **A Flutter app is built only if pilots show a need**, starting read-mostly (agenda of the day, patient lookup, waiting-room status) on top of `/api/v1`, with a local cache (Drift/SQLite) for read-only offline use. Writes stay online-only until a conflict strategy is designed.
4. **Full offline write sync is explicitly out of scope** for now: two assistants editing the same appointment offline creates conflicts that are hard to resolve safely for clinical data.

## Measures that decide the next step

- More than 20 % of pilot sessions hitting network errors (Vercel logs, client error reports).
- At least 3 of 5 pilot clinics asking for the phone app after 4 weeks.
- Dentists using the agenda between patients from their phone (user-agent share in the sessions table).

## Consequences

- No duplicated business logic in two clients during the pilot.
- The API is stable and versioned, so a Flutter team (Riverpod + Go Router, as preferred) can start without server changes.
- Self-hosted (on-premise) installs, see `deploy-algeria.md`, remain the answer for clinics whose internet is unusable: the server sits on the clinic's LAN.
