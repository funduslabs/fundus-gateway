# @funduslabs/mcp-gateway-contracts

## 0.1.0

### Minor Changes

- 4711313: Add the access model and the event catalogue: `permissions` (the tenant-wide permissions of ADR 0001, declared in the manifest with English and German texts), `schemaFragment` (the SpiceDB fragment of ADR 0001 §2) with `schemaTypes` and `objectPermissions`, and `eventCatalogue` with a strict zod schema of `data`, the actors it allows and the realtime audience of every event type, plus `eventTypes`, `eventSchema`, `eventAudienceOf` and the types `McpGatewayEventType`, `McpGatewayEventData`, `McpGatewayEvent` and `EventDefinition`. The manifest moves to manifest version 1 of `@funduslabs/manifest` 0.2 (`manifestVersion`, localized `name` and `description`, `requiredPlatformVersion` `^0.0`, `eventPrefix`, `module`, the offered `slots`) and declares the permissions, the fragment and every event type.
- d566a72: Add `@funduslabs/mcp-gateway-contracts`: the gateway's `manifest` (validated with `@funduslabs/manifest`, served at `manifestPath`), its `slug`, `eventPrefix` (`mcp_gateway`) and `eventSource` (`fundus-mcp-gateway`), the `idPrefixes` for `createId`, and the plugin `slots` the console offers with their props (`ServerDetailTabsProps`).
