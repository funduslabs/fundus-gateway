---
"@fundusstack/mcp-gateway-contracts": minor
---

BREAKING: the exports follow the names of the code style. `slug` is now `SLUG` and `permissions` is `PERMISSIONS`; the types carry the prefix `I`: `IEventDefinition`, `IMcpGatewayActor`, `IMcpGatewayEvent`, `IMcpGatewayEventAudience`, `IMcpGatewayEventData`, `IMcpGatewayEventType`, `IServerTabMeta` and `IServerTabsProps`. Their shapes and the event payloads do not change.
