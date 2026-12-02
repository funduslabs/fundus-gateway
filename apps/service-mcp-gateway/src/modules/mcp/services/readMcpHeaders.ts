import { decodeHeaderValue } from "@funduslabs/mcp-gateway-upstream";
import { mcpErrorCodes } from "@funduslabs/mcp-gateway-contracts";
import { headerMismatch } from "../headerMismatch.ts";
import type { McpHeaders } from "../interfaces/McpHeaders.ts";
import { mcpError } from "../mcpError.ts";
import { methodNotFound } from "../methodNotFound.ts";
import { supportedProtocolVersions } from "../mcpConstants.ts";
import { isServedMethod } from "./isServedMethod.ts";

/**
 * Reads the protocol headers before the body and rejects early (ADR 0002
 * §2.2): `MCP-Protocol-Version` is required on every POST (`400` `-32020`
 * without it) and must be a supported version (`400` `-32022` listing the
 * supported ones); an `Mcp-Method` the endpoint does not serve is `404`
 * `-32601`. The body still decides: `checkMcpHeaders` compares every header
 * with it.
 */
export function readMcpHeaders(headers: Headers): McpHeaders {
  const protocolVersion = headers.get("mcp-protocol-version");
  if (protocolVersion === null) {
    throw headerMismatch("MCP-Protocol-Version", "MCP-Protocol-Version is required.");
  }
  if (!supportedProtocolVersions.includes(protocolVersion)) {
    throw mcpError({
      status: 400,
      code: mcpErrorCodes.unsupportedProtocolVersion,
      reason: "unsupported_protocol_version",
      message: `Unsupported protocol version; the MCP gateway supports ${supportedProtocolVersions.join(", ")}.`,
      data: { supported: [...supportedProtocolVersions], requested: protocolVersion },
    });
  }
  const method = headers.get("mcp-method");
  if (method !== null && !isServedMethod(method)) throw methodNotFound();
  const name = headers.get("mcp-name");
  return {
    protocolVersion,
    ...(method === null ? {} : { method }),
    ...(name === null ? {} : { name: decodeHeaderValue(name) ?? null }),
  };
}
