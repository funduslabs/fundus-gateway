---
"@fundusstack/mcp-gateway-sdk": minor
"@fundusstack/module-mcp-gateway": patch
"@fundusstack/service-mcp-gateway": patch
---

The SDK returns results instead of throwing (FUN-261 part E), on `@fundusstack/api-client` 0.3. Every resource method returns an `IResult` of `@fundusstack/core` whose error is an `ApiError` (`code`, `detail`, `status`, `errors`, `retryAfter`); `list()` yields one result per item, and `collect(list())` gives them all or the error. `bearerToken` returns the transport as a result (`bad_request` for an empty token), and a token function that throws fails the request with `unauthenticated`. A refused tenant URL no longer throws when the client is created: every request of that client fails with `bad_request` (or `forbidden` for another origin than a module's page), and so does a request for another origin. The React hooks unwrap the results inside their query functions; `valueOrThrow` (from `@fundusstack/mcp-gateway-sdk/react`) does the same for your own `queryFn` and `mutationFn`, throwing an `Error` whose `cause` is the `ApiError`, and `apiErrorOf(query.error)` reads it back. A hook without a `McpGatewayClientProvider` fails its query with `internal` instead of throwing while it renders.

The console reads refusals from the `ApiError`, with the same messages and field pointers. The gateway's client for upstream MCP servers reports failures as results with the same upstream codes, statuses and details; the MCP endpoint answers as before.
