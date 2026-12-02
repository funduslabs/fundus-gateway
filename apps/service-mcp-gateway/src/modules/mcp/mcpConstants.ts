import { slug } from "@funduslabs/mcp-gateway-contracts";
import { protocolVersion } from "@funduslabs/mcp-gateway-upstream";

/** The protocol versions the endpoint accepts: only MCP 2026-07-28 (ADR 0002 §2.1). */
export const supportedProtocolVersions: readonly string[] = [protocolVersion];

/** The `_meta` keys of MCP 2026-07-28 the endpoint reads and writes. */
export const metaKeys = {
  protocolVersion: "io.modelcontextprotocol/protocolVersion",
  clientCapabilities: "io.modelcontextprotocol/clientCapabilities",
  clientInfo: "io.modelcontextprotocol/clientInfo",
  serverInfo: "io.modelcontextprotocol/serverInfo",
  /** The gateway's own key: the servers whose items a list left out because their definitions could not be checked (ADR 0016). */
  unavailableServers: "io.github.funduslabs/unavailableServers",
} as const;

/** The methods whose item `Mcp-Name` repeats, and the parameter it mirrors. */
export const namedMethods: Readonly<Record<string, "name" | "uri">> = {
  "tools/call": "name",
  "prompts/get": "name",
  "resources/read": "uri",
};

/**
 * The notifications a client may send: MCP 2026-07-28 defines only
 * `notifications/cancelled`, which over Streamable HTTP has no effect
 * (closing the stream cancels); it is accepted with `202`.
 */
export const acceptedNotifications: readonly string[] = ["notifications/cancelled"];

/**
 * `ttlMs` of `server/discover` and `tools/list`, capped at the interval of the definition
 * checks, so a client never keeps capabilities longer than a change takes
 * to be detected (ADR 0002 §4.5).
 */
export const discoveryTtlMs = 60_000;

/** `name` of the gateway in `serverInfo`. */
export const serverName = "fundus-mcp-gateway";

/** Checks per evaluation of the platform's authorisation API. */
export const maxChecksPerEvaluation = 500;

/**
 * The methods that ask `gateway#admitted` in the same evaluation as the
 * permissions on their items (`evaluateForCaller`), so the call path costs
 * one request to the authorisation API (ADR 0001 §3); every other method
 * is admitted before its handler runs.
 */
export const methodsAdmittingInTheirEvaluation: readonly string[] = ["tools/list", "tools/call"];

/**
 * Bytes of pinned definitions one `tools/list` page holds at most; a page
 * always holds at least one tool, however large (ADR 0016).
 */
export const toolsPageBytes = 1_048_576;

/** The console's catalog at the tenant origin, which shows every tool a person may find and why they cannot use it (ADR 0014). */
export const catalogPath = `/${slug}/catalog`;
