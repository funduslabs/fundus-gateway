---
"@fundusstack/mcp-gateway-contracts": minor
---

Breaking: the plugin slots are replaced by extension points. `slots` and `ServerDetailTabsProps` are removed; the new entry `@fundusstack/mcp-gateway-contracts/extension-points` exports `serverTabs`, the extension point `mcp-gateway.server.tabs` (tabs on the page of an MCP server, any number of `component` plugins with `meta` `{ label: { en, de } }` and the props `{ serverId }`), and its types `ServerTabMeta` and `ServerTabsProps`. The entry needs `@fundusstack/module-sdk` 0.9 or a later 0.x as an optional peer dependency; the root entry does not. The earlier `manifest` no longer declares the console's navigation or slots, which are part of the console's module configuration now.
