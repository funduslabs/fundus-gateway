import { randomBytes } from "node:crypto";
import { formatTraceparent } from "@funduslabs/server";
import { encodeHeaderValue } from "./encodeHeaderValue.ts";
import type { UpstreamHeadersInput } from "./interfaces/UpstreamHeadersInput.ts";
import { protocolVersion } from "./protocolVersion.ts";

/** Headers the gateway sets itself; a credential header may not replace them. */
const RESERVED = new Set([
  "accept",
  "accept-encoding",
  "connection",
  "content-length",
  "content-type",
  "host",
  "te",
  "traceparent",
  "tracestate",
  "transfer-encoding",
  "upgrade",
]);

/** An HTTP token, the allowed characters of a header name. */
const TOKEN = /^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/u;

/**
 * Every header of an upstream request, generated, never copied from the
 * client (ADR 0002 §6.2, §6.3): content negotiation, `MCP-Protocol-Version`,
 * `Mcp-Method`, `Mcp-Name` and `Mcp-Param-*`, a child `traceparent` of the
 * caller's trace, and the caller's credential headers.
 */
export function buildUpstreamHeaders(input: UpstreamHeadersInput): Record<string, string> {
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(input.credentialHeaders ?? {})) {
    const key = name.toLowerCase();
    if (!TOKEN.test(name) || RESERVED.has(key) || key.startsWith("mcp-")) {
      throw new TypeError(`The header ${name} cannot be supplied for an upstream request.`);
    }
    headers[key] = value;
  }
  const paramNames = new Set<string>();
  for (const name of Object.keys(input.paramHeaders ?? {})) {
    if (!TOKEN.test(name)) throw new TypeError(`Mcp-Param-${name} is no valid header name.`);
    // Header names ignore case, so `Region` and `region` would silently overwrite each other.
    if (paramNames.has(name.toLowerCase())) throw new TypeError(`Mcp-Param-${name} is given twice.`);
    paramNames.add(name.toLowerCase());
  }
  Object.assign(headers, {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    "accept-encoding": "gzip, deflate, br",
    "mcp-protocol-version": protocolVersion,
    "mcp-method": input.method,
    ...(input.name === undefined ? {} : { "mcp-name": encodeHeaderValue(input.name) }),
    ...Object.fromEntries(
      Object.entries(input.paramHeaders ?? {}).map(([name, value]) => [
        `mcp-param-${name.toLowerCase()}`,
        encodeHeaderValue(value),
      ]),
    ),
    ...(input.trace === undefined
      ? {}
      : { traceparent: formatTraceparent({ ...input.trace, spanId: randomBytes(8).toString("hex") }) }),
  });
  return headers;
}
