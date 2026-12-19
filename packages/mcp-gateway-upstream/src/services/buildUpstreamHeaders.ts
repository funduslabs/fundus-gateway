import { randomBytes } from "node:crypto";
import { err, type IResult, ok } from "@fundusstack/core";
import { formatTraceparent } from "@fundusstack/server";
import { encodeHeaderValue } from "./encodeHeaderValue.ts";
import type { UpstreamError } from "../interfaces/UpstreamError.ts";
import type { UpstreamHeadersInput } from "../interfaces/UpstreamHeadersInput.ts";
import { protocolVersion } from "../constants/protocolVersion.ts";
import { upstreamError } from "./upstreamError.ts";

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
 * client: content negotiation, `MCP-Protocol-Version`,
 * `Mcp-Method`, `Mcp-Name` and `Mcp-Param-*`, a child `traceparent` of the
 * caller's trace, and the caller's credential headers. A credential header
 * that would replace one of them, or a param header that is no header name or
 * given twice, is `internal`: the gateway built a request it must not send.
 */
export function buildUpstreamHeaders(
  input: UpstreamHeadersInput,
): IResult<Record<string, string>, UpstreamError> {
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(input.credentialHeaders ?? {})) {
    const key = name.toLowerCase();
    if (!TOKEN.test(name) || RESERVED.has(key) || key.startsWith("mcp-")) {
      return err(upstreamError("internal", `The header ${name} cannot be supplied for an upstream request.`));
    }
    headers[key] = value;
  }
  const paramNames = new Set<string>();
  for (const name of Object.keys(input.paramHeaders ?? {})) {
    if (!TOKEN.test(name))
      return err(upstreamError("internal", `Mcp-Param-${name} is no valid header name.`));
    // Header names ignore case, so `Region` and `region` would silently overwrite each other.
    if (paramNames.has(name.toLowerCase()))
      return err(upstreamError("internal", `Mcp-Param-${name} is given twice.`));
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
  return ok(headers);
}
