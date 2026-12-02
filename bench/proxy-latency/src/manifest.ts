import { settings } from "./settings.ts";

/** A localized text with the same words in English and German. */
function text(words: string): { en: string; de: string } {
  return { en: words, de: words };
}

/**
 * The SpiceDB fragment of ADR 0001 §2 (gateway, server, tool), without the
 * doc comments. The benchmark checks the batch a `tools/call` costs:
 * `gateway#admitted`, `tool#admit` and `tool#call`. One change: the
 * platform's `PATCH /authz/relationships` refuses wildcard subjects
 * (`user:*`), so `approved`, `blocked` and `observed` take plain subjects
 * and the benchmark approves for the one user. The permissions, and so the
 * work of a check, are the same.
 */
const schema = `
definition mcp_gateway/gateway {
  relation tenant: tenant
  relation blocked: user | service_account
  permission admitted = (tenant->mcp_gateway_use - blocked) & tenant->member
}

definition mcp_gateway/server {
  relation tenant: tenant
  relation gateway: mcp_gateway/gateway
  relation approved: user | service_account
  relation blocked: user | service_account
  relation observed: user | service_account
  relation tool_grantee: user | service_account | team#member | team#all_members
  permission available = (approved - blocked) & gateway.all(admitted) & tenant->member
}

definition mcp_gateway/tool {
  relation tenant: tenant
  relation server: mcp_gateway/server
  relation approved: user | service_account
  relation blocked: user | service_account
  relation grantee: user | service_account | team#member | team#all_members
  permission available = (approved - blocked) & server.all(available) & tenant->member
  permission call = (grantee + server.all(tool_grantee)) & available & tenant->member
  permission admit = (call + (available & server.all(observed))) & tenant->member
}
`;

/** The manifest the benchmark's gateway serves at `/fundus-manifest.json`. */
export const manifest = {
  manifestVersion: 1,
  id: settings.productSlug,
  name: text("MCP Gateway"),
  description: text("Benchmark stand-in of the MCP Gateway."),
  version: "0.0.0",
  requiredPlatformVersion: "^0.0",
  module: { entry: "/mf-manifest.json" },
  eventPrefix: "mcp_gateway",
  schema,
  events: [settings.eventType],
  oauthResources: ["/mcp/{virtualServer}"],
};
