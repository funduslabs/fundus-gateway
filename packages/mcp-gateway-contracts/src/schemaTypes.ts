/**
 * The object types of the gateway's SpiceDB schema fragment
 * ({@link schemaFragment}), for relationship writes and checks. Ids are
 * `createId` ids of the gateway's records; the one `gateway` object of a
 * tenant uses the tenant id (ADR 0001 §2).
 */
export const schemaTypes = {
  gateway: "mcp_gateway/gateway",
  server: "mcp_gateway/server",
  tool: "mcp_gateway/tool",
  prompt: "mcp_gateway/prompt",
} as const;
