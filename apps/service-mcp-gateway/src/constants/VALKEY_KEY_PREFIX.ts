/**
 * The prefix of every Valkey key of the gateway. The installation's Valkey is
 * shared, and the gateway's ACL user may only touch keys `mcp-gateway:*`.
 */
export const VALKEY_KEY_PREFIX = "mcp-gateway:";
