import { randomBytes } from "node:crypto";
import { err, type IResult, ok } from "@fundusstack/core";
import { formatTraceparent } from "@fundusstack/server";
import { encodeHeaderValue } from "./encodeHeaderValue.ts";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";
import type { IBuildUpstreamHeadersArgs } from "../interfaces/IBuildUpstreamHeadersArgs.ts";
import { PROTOCOL_VERSION } from "../constants/PROTOCOL_VERSION.ts";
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
 *
 * @param input - The JSON-RPC method, the item's upstream name, the `Mcp-Param-*` values, the caller's
 *   credential headers and trace.
 * @returns The headers by lower-case name, or `internal` for a header the gateway must not send.
 */
export function buildUpstreamHeaders(
  input: IBuildUpstreamHeadersArgs,
): IResult<Record<string, string>, IUpstreamError> {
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
    "mcp-protocol-version": PROTOCOL_VERSION,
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
