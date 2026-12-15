---
"@fundusstack/mcp-gateway-contracts": minor
"@fundusstack/mcp-gateway-sdk": minor
"@fundusstack/service-mcp-gateway": minor
---

Every resource of the gateway has a UUIDv7 as its id (§ 8.7 (1)), declared with `format: uuid` (component `Id`); references to the platform's tenants, users, teams and service accounts keep its ids (`PlatformId`). **Breaking:** `idPrefixes` and `IdPrefix` are removed from the contracts, and the event `data` of the catalogue accepts only UUIDv7s for the gateway's ids. The SDK refuses an id that is no UUIDv7 before it sends a request. Migration `0019_uuid_resource_ids` checks the id of every table of the gateway's resources and does not convert the prefixed ids of earlier versions: it fails on a database that holds them, so create the database anew.
