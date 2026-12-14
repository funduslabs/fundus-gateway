---
"@funduslabs/service-mcp-gateway": minor
---

**Breaking:** a call writes no event. `tools/call` leaves its audit record only, allowed, refused or observed, and the sweeper finalises a lost record as `unknown` without one; nothing reaches the outbox, the platform or a tenant webhook per call. `POST /mcp/{virtualServer}` declares `x-fundus-events: []`. Forward calls to a SIEM by exporting the audit log as JSON or OCSF (`.docs/siem-export.md`, formerly `.docs/siem-forwarding.md`). The console refreshes the audit log and the overview's counts when its window gets the focus back.
