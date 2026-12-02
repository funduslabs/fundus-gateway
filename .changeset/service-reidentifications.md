---
"@funduslabs/service-mcp-gateway": minor
---

Four-eyes re-identification of a pseudonymised person in the audit log (FUN-84, ADR 0003 §3, ADR 0027): `POST /v1/reidentifications` cites audit records of one pseudonym with a reason, a second person approves or rejects with a comment (`/approve`, `/reject`, through `@funduslabs/approvals`), and the requester reveals the identity once within `audit.reidentification.revealWindowHours` (`/reveal`, through `@funduslabs/pseudonymization`); `GET /v1/reidentifications` and `/{id}`. A sweeper closes requests nobody decided within 7 days and approvals nobody revealed; after a restore, `audit.reidentification.restoredAt` closes every earlier one as `restored`. Tables `reidentifications_request` and `reidentifications_deadline`; `approvals_request` gains `expires_at` and the subject type `pseudonym`, whose requests `/v1/approvals` never shows.
