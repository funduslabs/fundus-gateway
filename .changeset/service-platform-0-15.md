---
"@fundusstack/service-mcp-gateway": minor
---

**Breaking:** the manifest requires platform `^0.15`: the gateway needs the platform's internal address, the way out of `service-gateway` and `platform.product.purge_due`, which came with 0.14, and is run and tested with fundus-platform 0.15.0.
