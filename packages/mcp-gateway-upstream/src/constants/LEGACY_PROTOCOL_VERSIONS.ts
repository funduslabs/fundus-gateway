/**
 * The legacy MCP versions, with an `initialize` handshake and sessions, the
 * gateway speaks with an upstream server that does not speak
 * `PROTOCOL_VERSION`; the first is offered.
 */
export const LEGACY_PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"] as const;
