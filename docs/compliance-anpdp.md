# Compliance checklist: Law 18-07 and the ANPDP

> Working checklist for the founder and pilot clinics, **not legal advice**. Have an Algerian lawyer review it, and the legal pages (`/legal/terms`, `/legal/privacy`), before charging clinics.

Law 18-07 of 10 June 2018 (protection of natural persons in the processing of personal data), administered by the ANPDP (Autorité nationale de protection des données à caractère personnel). Health data is sensitive data.

## Roles

- **The clinic** is the controller (responsable du traitement): it decides why patient data is processed.
- **Sinna's publisher** is the processor (sous-traitant): it processes only on the clinic's instructions. A written processing agreement (contrat de sous-traitance) between the two is required.

## For each clinic (controller)

| # | Item | How Sinna helps |
|---|---|---|
| 1 | Declare the processing to the ANPDP, or request prior authorisation for sensitive (health) data | Provide a pre-filled description: purposes, data categories, recipients, retention, security measures (this document) |
| 2 | Collect patient consent and inform patients | Consent checkbox and timestamp on every patient file; preferred language FR/AR |
| 3 | Respect access, rectification and opposition rights | Patient file is printable; editing and archiving are logged |
| 4 | Keep data no longer than necessary | Archive function; export on request; deletion within 90 days of termination (to formalise) |
| 5 | Keep a register of processing activities | Audit log covers access and changes |
| 6 | Medical secrecy | Role-based access: accountant has no clinical access; assistant has no financial reports |

## For the publisher (processor)

| # | Item | Status |
|---|---|---|
| 1 | Processing agreement template with each clinic | To write (include security annex below) |
| 2 | Data location | Cloud demo in the EU (Frankfurt). **Cross-border transfer of health data needs ANPDP authorisation** → offer hosting in Algeria (Docker stack) for paying clinics |
| 3 | Security measures (art. 38-39) | Done: HTTPS/HSTS, CSP, bcrypt passwords, 2FA, lockout, per-clinic isolation on every query, audit log, encrypted nightly backups (self-hosted), file type checks on uploads |
| 4 | Breach procedure | To write: detect (audit log, alerts), contain (revoke sessions/tokens), notify clinic within 72 h, document |
| 5 | Sub-processors listed | Vercel (hosting, EU), Neon (database, EU), Resend (e-mail), Chargily (payments, Algeria), the chosen SMS gateway |
| 6 | Staff confidentiality | Signed confidentiality clause for anyone with production access |
| 7 | Retention after termination | Export + deletion within 90 days, stated in the terms |

## Commerce and invoicing

- Register the business (CNRC) and get a NIF before invoicing; Chargily requires them for live payments.
- Prices on the billing page are shown TTC in DA; confirm the VAT treatment of SaaS with an accountant.

## Before the first paid clinic

- [ ] Lawyer review of terms, privacy policy and processing agreement
- [ ] Hosting decision per clinic (EU with authorisation vs Algeria)
- [ ] Breach procedure written and rehearsed once
- [ ] ANPDP declaration file template ready for clinics
