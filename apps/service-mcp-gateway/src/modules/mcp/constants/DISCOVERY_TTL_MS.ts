/**
 * `ttlMs` of `server/discover` and `tools/list`, capped at the interval of the definition
 * checks, so a client never keeps capabilities longer than a change takes
 * to be detected.
 */
export const DISCOVERY_TTL_MS = 60_000;
