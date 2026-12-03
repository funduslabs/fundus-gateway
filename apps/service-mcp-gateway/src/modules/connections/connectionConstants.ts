/** An access token that expires within this many milliseconds is renewed before a call (ADR 0025 §6). */
export const refreshAheadMs = 30_000;

/** How long a renewal may take; not tied to the request, so a rotated grant is always stored. */
export const refreshTimeoutMs = 15_000;

/** A connection's last use is recorded at most this often, so a call rarely writes. */
export const lastUseResolutionMs = 60_000;

/** The name of the gateway's client at target systems, shown on their consent screens. */
export const clientName = "Fundus MCP Gateway";

/** The console's "My connections" page on the tenant origin (the module's route `connections`). */
export const connectionsPagePath = "/mcp-gateway/connections";

/** The statuses of a connection in "My connections": usable now, or to connect again. */
export const connectionStatuses = ["active", "broken"] as const;
