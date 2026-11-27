# Sinna REST API v1

Base URL: `https://<your-domain>/api/v1`. JSON only. All responses are `{ "data": … }` or `{ "error": "…" }`.

## Authentication

Each user creates personal tokens in **Mon compte › Jetons d'accès API** (max 5 active). A token is shown once and stored only as a SHA-256 hash.

```
Authorization: Bearer sk_sinna_XXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXXX
```

A token has exactly the permissions of its user's role (same matrix as the web app). Revoking the token, deactivating the user or changing their role takes effect on the next request. Every patient-file read through the API is written to the audit log (`patient.view`, detail `API`).

| Status | Meaning |
|---|---|
| 401 | Missing, malformed, revoked token or inactive user |
| 402 | Subscription expired and `BILLING_ENFORCE=true` (writes only) |
| 403 | The role lacks the permission |
| 404 | Not found in this clinic |
| 422 | Invalid input (`issues` lists the fields) |

## Endpoints

### `GET /me`
Permission: `dashboard.view`. Returns the user (id, name, email, role, permissions) and the clinic (id, name, city, opening hours).

### `GET /patients?q=&limit=50&offset=0&updatedSince=`
Permission: `patients.read`. Search by name, phone or file number. No medical fields in the list. `nextOffset` is `null` on the last page. `limit` ≤ 100.

### `GET /patients/{id}`
Permission: `patients.read`. Full file. Medical fields (allergies, conditions, medications, blood group) only with `medical.read`; the dental chart (`chart`) only with `clinical.read`.

### `GET /appointments?from=YYYY-MM-DD&to=YYYY-MM-DD&dentistId=`
Permission: `agenda.read`. Dates are Algiers local days, inclusive, 1 to 31 days, default today. Each item includes the patient's name, phone and file number and the dentist's name.

### `POST /appointments/{id}/status`
Permission: `agenda.write`. Body `{ "status": "booked" | "confirmed" | "arrived" | "in_chair" | "done" | "no_show" | "cancelled" }`. `arrived` stamps the arrival time used by the waiting room.

## Example

```bash
curl -s https://sinna-dental.vercel.app/api/v1/appointments?from=2026-11-28 \
  -H "Authorization: Bearer $SINNA_TOKEN"
```
