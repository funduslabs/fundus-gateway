import { randomBytes } from "node:crypto";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { formatTraceparent } from "@fundusstack/server-sdk/http";
import { encodeHeaderValue } from "./encodeHeaderValue.ts";
import type { IUpstreamError } from "../interfaces/IUpstreamError.ts";
import type { IBuildUpstreamHeadersArgs } from "../interfaces/IBuildUpstreamHeadersArgs.ts";
import type { ILegacyHeaders } from "../interfaces/ILegacyHeaders.ts";
import { PROTOCOL_VERSION } from "../constants/PROTOCOL_VERSION.ts";
import { upstreamError } from "../errors/upstreamError.ts";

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
 * The caller's credential headers by lower-case name.
 *
 * @param input - The arguments of `buildUpstreamHeaders`.
 * @returns The headers, or `internal` for one that would replace a header the gateway sets.
 */
function credentialHeadersOf(
  input: IBuildUpstreamHeadersArgs,
): IResult<Record<string, string>, IUpstreamError> {
  const headers: Record<string, string> = {};
  for (const [name, value] of Object.entries(input.credentialHeaders ?? {})) {
    const key = name.toLowerCase();
    if (!TOKEN.test(name) || RESERVED.has(key) || key.startsWith("mcp-")) {
      return err(
        upstreamError({
          code: "internal",
          detail: `The header ${name} cannot be supplied for an upstream request.`,
        }),
      );
    }
    headers[key] = value;
  }
  return ok(headers);
}

/**
 * Why the `Mcp-Param-*` names cannot be sent, if they cannot.
 *
 * @param input - The arguments of `buildUpstreamHeaders`.
 * @returns `internal` for a name that is no header name or given twice, else `undefined`.
 */
function paramHeadersProblem(input: IBuildUpstreamHeadersArgs): IUpstreamError | undefined {
  const paramNames = new Set<string>();
  for (const name of Object.keys(input.paramHeaders ?? {})) {
    if (!TOKEN.test(name))
      return upstreamError({ code: "internal", detail: `Mcp-Param-${name} is no valid header name.` });
    // Header names ignore case, so `Region` and `region` would silently overwrite each other.
    if (paramNames.has(name.toLowerCase()))
      return upstreamError({ code: "internal", detail: `Mcp-Param-${name} is given twice.` });
    paramNames.add(name.toLowerCase());
  }
  return undefined;
}

/**
 * The protocol headers of MCP 2026-07-28: the version, the method, the item's name and `Mcp-Param-*`.
 *
 * @param input - The arguments of `buildUpstreamHeaders`.
 * @returns The headers by lower-case name.
 */
function modernHeadersOf(input: IBuildUpstreamHeadersArgs): Record<string, string> {
  return {
    "mcp-protocol-version": PROTOCOL_VERSION,
    "mcp-method": input.method,
    ...(input.name === undefined ? {} : { "mcp-name": encodeHeaderValue(input.name) }),
    ...Object.fromEntries(
      Object.entries(input.paramHeaders ?? {}).map(([name, value]) => [
        `mcp-param-${name.toLowerCase()}`,
        encodeHeaderValue(value),
      ]),
    ),
  };
}

/**
 * The protocol headers of a legacy version: the negotiated version and the session, once there are.
 *
 * @param legacy - The server's version and session.
 * @returns The headers by lower-case name.
 */
function legacyHeadersOf(legacy: ILegacyHeaders): Record<string, string> {
  return {
    ...(legacy.protocolVersion === undefined ? {} : { "mcp-protocol-version": legacy.protocolVersion }),
    ...(legacy.sessionId === undefined ? {} : { "mcp-session-id": legacy.sessionId }),
  };
}

/**
 * The headers the gateway sets itself: content negotiation, the MCP headers and the trace.
 *
 * @param input - The arguments of `buildUpstreamHeaders`.
 * @returns The headers by lower-case name.
 */
function generatedHeadersOf(input: IBuildUpstreamHeadersArgs): Record<string, string> {
  return {
    "content-type": "application/json",
    accept: "application/json, text/event-stream",
    "accept-encoding": "gzip, deflate, br",
    ...(input.legacy === undefined ? modernHeadersOf(input) : legacyHeadersOf(input.legacy)),
    ...(input.trace === undefined
      ? {}
      : { traceparent: formatTraceparent({ ...input.trace, spanId: randomBytes(8).toString("hex") }) }),
  };
}

/**
 * Every header of an upstream request, generated, never copied from the
 * client: content negotiation, `MCP-Protocol-Version`,
 * `Mcp-Method`, `Mcp-Name` and `Mcp-Param-*` (for a legacy server its
 * negotiated version and `Mcp-Session-Id` instead), a child `traceparent`
 * of the caller's trace, and the caller's credential headers. A credential header
 * that would replace one of them, or a param header that is no header name or
 * given twice, is `internal`: the gateway built a request it must not send.
 *
 * @param input - The JSON-RPC method, the item's upstream name, the `Mcp-Param-*` values, the caller's
 *   credential headers and trace, and a legacy server's version and session.
 * @returns The headers by lower-case name, or `internal` for a header the gateway must not send.
 */
export function buildUpstreamHeaders(
  input: IBuildUpstreamHeadersArgs,
): IResult<Record<string, string>, IUpstreamError> {
  const headers = credentialHeadersOf(input);
  if (!headers.isOk) return headers;
  const problem = paramHeadersProblem(input);
  if (problem !== undefined) return err(problem);
  return ok(Object.assign(headers.value, generatedHeadersOf(input)));
}
