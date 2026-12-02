import { decodeHeaderValue } from "@funduslabs/mcp-gateway-upstream";
import { mcpErrorCodes } from "@funduslabs/mcp-gateway-contracts";
import { headerMismatch } from "../headerMismatch.ts";
import type { McpHeaders } from "../interfaces/McpHeaders.ts";
import { mcpError } from "../mcpError.ts";
import { supportedProtocolVersions } from "../mcpConstants.ts";

/**
 * Reads the protocol headers once the body was parsed, so that a refusal
 * answers the request's id (ADR 0014): `MCP-Protocol-Version` is required
 * on every POST (`400` `-32020` without it) and must be a supported version
 * (`400` `-32022` listing the supported ones). The body decides:
 * `checkMcpHeaders` compares `Mcp-Method` and `Mcp-Name` with it before
 * the method is looked up.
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
  const name = headers.get("mcp-name");
  return {
    protocolVersion,
    ...(method === null ? {} : { method }),
    ...(name === null ? {} : { name: decodeHeaderValue(name) ?? null }),
  };
}
