import { decodeHeaderValue } from "../../../services/decodeHeaderValue.ts";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import type { IMcpError } from "../../../interfaces/IMcpError.ts";
import { headerMismatch } from "../errors/headerMismatch.ts";
import type { IMcpHeaders } from "../interfaces/IMcpHeaders.ts";
import type { IMcpMessage } from "../interfaces/IMcpMessage.ts";
import { mcpError } from "../../../errors/mcpError.ts";
import { META_KEYS } from "../constants/META_KEYS.ts";
import { isObjectRecord } from "./isObjectRecord.ts";
import { supportedProtocolVersions } from "../constants/supportedProtocolVersions.ts";

/** The prefix of the headers that mirror tool arguments, as `Headers` names them (lower case). */
const PARAM_PREFIX = "mcp-param-";

/**
 * Reads the protocol headers once the body was parsed, so that a refusal
 * answers the request's id: `MCP-Protocol-Version` is required
 * on every POST (`400` `-32020` without it) and must be a supported version
 * (`400` `-32022` listing the supported ones), unless the body states
 * another version, which is a mismatch (`-32020`). The body decides:
 * `checkMcpHeaders` compares `Mcp-Method` and `Mcp-Name` with it before
 * the method is looked up.
 *
 * @param headers - The request's HTTP headers.
 * @param message - The parsed message, whose `_meta` may state a protocol version.
 * @returns The protocol version, `Mcp-Method`, `Mcp-Name` and `Mcp-Param-*` headers, or the `-32020` or `-32022` error.
 */
export function readMcpHeaders(headers: Headers, message: IMcpMessage): IResult<IMcpHeaders, IMcpError> {
  const protocolVersion = headers.get("mcp-protocol-version");
  if (protocolVersion === null) {
    return err(headerMismatch("MCP-Protocol-Version", "MCP-Protocol-Version is required."));
  }
  if (!supportedProtocolVersions.includes(protocolVersion))
    return err(unsupportedVersionOf(protocolVersion, message));
  const method = headers.get("mcp-method");
  const name = headers.get("mcp-name");
  // Without a prototype: `Mcp-Param-__proto__` is a header like any other.
  const params: Record<string, string | null> = Object.create(null);
  headers.forEach((value, header) => {
    if (header.startsWith(PARAM_PREFIX))
      params[header.slice(PARAM_PREFIX.length)] = decodeHeaderValue(value) ?? null;
  });
  return ok({
    protocolVersion,
    ...(method === null ? {} : { method }),
    ...(name === null ? {} : { name: decodeHeaderValue(name) ?? null }),
    params,
  });
}

/**
 * The refusal of a protocol version the gateway does not support: a mismatch (`-32020`) when the body states another
 * version, `-32022` listing the supported ones otherwise.
 *
 * @param protocolVersion - The `MCP-Protocol-Version` header.
 * @param message - The parsed message, whose `_meta` may state a protocol version.
 * @returns The JSON-RPC error.
 */
function unsupportedVersionOf(protocolVersion: string, message: IMcpMessage): IMcpError {
  // A body that states another version makes it a mismatch, not a negotiation.
  const meta = message.params["_meta"];
  const stated = isObjectRecord(meta) ? meta[META_KEYS.protocolVersion] : undefined;
  if (typeof stated === "string" && stated !== protocolVersion) {
    return headerMismatch(
      "MCP-Protocol-Version",
      `MCP-Protocol-Version must repeat params._meta["${META_KEYS.protocolVersion}"].`,
    );
  }
  return mcpError({
    code: MCP_ERROR_CODES.unsupportedProtocolVersion,
    reason: "unsupported_protocol_version",
    message: `Unsupported protocol version; the gateway supports ${supportedProtocolVersions.join(", ")}.`,
    data: { supported: [...supportedProtocolVersions], requested: protocolVersion },
  });
}
