---
"@funduslabs/mcp-gateway-sdk": minor
"@funduslabs/service-mcp-gateway": minor
---

The service answers the console's question cards with aggregates under `/v1/overview` (denials, usage, pending, stopped); the SDK adds the `overview` resource and its hooks (`useDenialsOverview`, `useUsageOverview`, `usePendingOverview`, `useStoppedOverview`) for the aggregates of the console's overview (FUN-115, ADR 0031).
