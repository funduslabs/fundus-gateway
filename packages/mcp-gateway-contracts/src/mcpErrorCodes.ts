/**
 * The JSON-RPC error codes of the gateway's MCP endpoint (ADR 0002 §9 as
 * amended by ADR 0015). The protocol's own codes are used with their
 * meaning in MCP 2026-07-28; the gateway's refusals are application codes
 * outside the JSON-RPC reserved range (`-32768` to `-32000`), because MCP
 * forbids new codes in `-32000` to `-32019` and keeps `-32020` to `-32099`
 * for itself.
 */
export const mcpErrorCodes = {
  /** The body is not JSON. */
  parseError: -32700,
  /** The body is not one JSON-RPC request or notification, or the request is refused before its method runs. */
  invalidRequest: -32600,
  /** A method the gateway does not serve. */
  methodNotFound: -32601,
  /** Malformed parameters, an unknown item, invalid arguments or sealed state. */
  invalidParams: -32602,
  /** An error of the gateway; for a call, that it may have run and could not be recorded. */
  internalError: -32603,
  /** `MCP-Protocol-Version`, `Mcp-Method`, `Mcp-Name` or `Mcp-Param-*` missing or not matching the body. */
  headerMismatch: -32020,
  /** The request needs a client capability the client did not declare. */
  missingRequiredClientCapability: -32021,
  /** A protocol version other than 2026-07-28; `data` lists the supported ones. */
  unsupportedProtocolVersion: -32022,
  /** The caller lacks the permission; the message names it and links to the catalog. */
  permissionMissing: -31001,
  /** The item or its server awaits approval by an administrator. */
  awaitingApproval: -31002,
  /** An administrator stopped the item, its server or the caller (kill switch). */
  stopped: -31003,
  /** The caller has no connection to the target system; `data.url` connects one. */
  connectionMissing: -31004,
  /** The target system did not answer, or its server has not been checked recently enough. */
  upstreamUnavailable: -31005,
  /** The target system's answer exceeded the response size limit. */
  responseTooLarge: -31006,
  /** The server asked for input the gateway does not pass on. */
  inputRefused: -31007,
} as const;
