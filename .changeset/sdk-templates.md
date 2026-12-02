---
"@funduslabs/mcp-gateway-sdk": minor
---

Add the `templates` resource (`list`, `get`) for the catalog templates, registering a server from a template (`servers.register({ owner, template: { id, variables } })`, `template` on a server), `servers.recommendedPermissions(id)` (`{ items, etag }`) and `servers.applyRecommendedPermissions(id, grants, { ifMatch, idempotencyKey? })`; React hooks `useTemplates`, `useTemplate` and `useRecommendedPermissions`.
