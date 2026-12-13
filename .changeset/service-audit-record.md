---
"@funduslabs/service-mcp-gateway": minor
---

Record every `tools/call` in the audit log (ADR 0003, ADR 0022): one `audit_record` per call, an `in_flight` record before the upstream request, and a sweeper that finalises lost records as `unknown`. People are named by a pseudonym of `@funduslabs/pseudonymization`, never by their user id. **Breaking configuration:** the section `audit` is required, with `pseudonymKeys` (base64 of 32 random bytes per version, one tenant per entry with `tenancy: multi`) and `erasureJournal` (`url`, `ownerUrl`: a database of its own, outside the gateway's backups). The compose bundle and the Helm chart create both.
