/**
 * The object types of the gateway's SpiceDB schema fragment
 * ({@link schemaFragment}), for relationship writes and checks. Ids are
 * `createId` ids of the gateway's records; the one `gateway` object of a
 * tenant uses the tenant id.
 */
export const SCHEMA_TYPES = {
  gateway: "gateway/gateway",
  server: "gateway/server",
  tool: "gateway/tool",
  prompt: "gateway/prompt",
} as const;
