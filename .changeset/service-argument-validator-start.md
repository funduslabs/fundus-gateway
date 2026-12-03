---
"@funduslabs/service-mcp-gateway": patch
---

The one-second deadline of an argument validation starts once its worker has loaded the validator, so a busy host no longer refuses the first calls of a new worker with `arguments_unchecked`; a worker that does not load within 10 s still refuses them.
