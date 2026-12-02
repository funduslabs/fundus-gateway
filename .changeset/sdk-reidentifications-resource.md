---
"@funduslabs/mcp-gateway-sdk": minor
---

Add the `reidentifications` resource (ADR 0003 §3, ADR 0027): `list`, `page` and `get` of the tenant's four-eyes re-identifications (`Reidentification`, with its `auditRecordIds` and `decision`, never the identity), `request({ auditRecordIds, reason })`, `approve(id, { reason })`, `reject(id, { reason })` and `reveal(id)`, which returns `{ reidentification, identity }` once; React hooks `useReidentifications` and `useReidentification`.
