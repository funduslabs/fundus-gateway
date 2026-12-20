---
"@fundusstack/mcp-gateway-sdk": minor
---

BREAKING: the SDK reads the API with `@fundusstack/api-client` 0.5 and re-exports its types under their new names: `ApiError` → `IApiError`, `ApiErrorObject` → `IApiErrorObject`, `FetchFunction` → `IFetchFunction`, `ListOperations` → `IListOperations`, `ModuleFetchTransport` → `IModuleFetchTransport`, `RequestOptions` → `IRequestSettings`, `ResourcePage` → `IResourcePage`, `SortedListInput` → `ISortedListSelection`. The old names are gone.

- Every resource is read with a zod schema of what the SDK checks; the same answers are accepted and refused as before, and attributes the SDK's types do not name are no longer passed on.
- A token function that throws one of core's codes `break_glass_user_required` or `identity_provider_required` now fails with that code instead of `unauthenticated`.
