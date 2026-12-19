import { createUuidV7 } from "@fundusstack/core";
import { encodeHeaderValue, PROTOCOL_VERSION } from "@fundusstack/mcp-gateway-upstream";
import { interpolate, sendHttpRequest } from "@fundusstack/testing";
import { forwardedHeadersOf } from "./forwardedHeadersOf.ts";
import { recordApiCall } from "./recordApiCall.ts";
import { sendTimedHttpRequest } from "./sendTimedHttpRequest.ts";
import type { GatewayWorld } from "../GatewayWorld.ts";
import type { McpSendInput } from "../interfaces/McpSendInput.ts";
import { requirePrincipal } from "../requirePrincipal.ts";

/** The methods whose item `Mcp-Name` repeats, and the parameter it mirrors. */
const NAMED: Readonly<Record<string, string>> = {
  "tools/call": "name",
  "prompts/get": "name",
  "resources/read": "uri",
};

/**
 * Sends an MCP message through the fake platform's proxy as a client of
 * MCP 2026-07-28 would: `Accept` with both media types, `application/json`,
 * `MCP-Protocol-Version`, and `Mcp-Method` and `Mcp-Name` taken from the
 * body when it has them; `headers` replace and `without` drop any of them.
 * `{tenantOrigin}` is the origin the scenario's requests reach the fake
 * platform at. With `direct`, the message goes to the gateway container with
 * a product JWT, as if the proxy had admitted it, to `service` if given. Records the call
 * (`recordApiCall`) unless the fake platform answered itself, and keeps
 * the exchange and when its response began and ended (`lastTiming`).
 * `signal` closes the request as a client that goes away; nothing is kept
 * then.
 */
export async function sendMcpMessage(world: GatewayWorld, input: McpSendInput): Promise<void> {
  const { fakePlatform } = world;
  world.values.set("tenantOrigin", new URL(fakePlatform.url).origin);
  const principal = requirePrincipal(world, input.name);
  let token = principal.token;
  if (input.application !== undefined) {
    const applicationId = world.values.get(input.application) ?? createUuidV7();
    world.values.set(input.application, applicationId);
    token = fakePlatform.issueAccessToken({ principalId: principal.id, applicationId });
  }
  const path = interpolate(input.path, world.values);
  const body = interpolate(input.body, world.values);
  const headers: Record<string, string> = {
    authorization: `Bearer ${token}`,
    accept: "application/json, text/event-stream",
    "content-type": "application/json",
    "mcp-protocol-version": PROTOCOL_VERSION,
    ...derivedHeadersOf(body),
  };
  for (const [name, value] of Object.entries(input.headers ?? {})) {
    headers[name.toLowerCase()] = interpolate(value, world.values);
  }
  for (const name of input.without ?? []) delete headers[name.toLowerCase()];
  if (input.direct === true) {
    const service = input.service ?? world.target ?? world.environment.service;
    headers["authorization"] = `Bearer ${await fakePlatform.mintProductJwt({ principalId: principal.id })}`;
    for (const [name, value] of Object.entries(forwardedHeadersOf(fakePlatform))) headers[name] ??= value;
    const request = { method: "POST", host: "127.0.0.1", path, headers, body };
    const response = await sendHttpRequest({ port: service.port, ...request });
    const operation = recordApiCall({ method: "POST", path, status: response.status });
    world.exchanges.push({ request, response, ...(operation === undefined ? {} : { operation }) });
    return;
  }
  const request = {
    method: "POST",
    host: new URL(fakePlatform.url).host,
    path: `/api/${fakePlatform.productSlug}${path}`,
    headers,
    body,
  };
  let timed;
  try {
    timed = await sendTimedHttpRequest({
      port: fakePlatform.port,
      ...request,
      ...(input.signal === undefined ? {} : { signal: input.signal }),
    });
  } catch (error) {
    if (input.signal?.aborted === true) return;
    throw error;
  }
  const { response, headersAfterMs, firstEventAfterMs, endedAfterMs } = timed;
  world.lastTiming = { headersAfterMs, firstEventAfterMs, endedAfterMs };
  const operation =
    response.headers["x-fundus-fake-platform-error"] === undefined
      ? recordApiCall({ method: "POST", path: fakePlatform.productPathOf(path), status: response.status })
      : undefined;
  world.exchanges.push({ request, response, ...(operation === undefined ? {} : { operation }) });
}

/** `Mcp-Method` and `Mcp-Name` of a body that is a JSON-RPC message; none for anything else. */
function derivedHeadersOf(body: string): Record<string, string> {
  let message: unknown;
  try {
    message = JSON.parse(body);
  } catch {
    return {};
  }
  if (typeof message !== "object" || message === null || !("method" in message)) return {};
  const { method } = message as { method: unknown };
  if (typeof method !== "string") return {};
  const params = (message as { params?: Record<string, unknown> }).params ?? {};
  const field = NAMED[method];
  const name = field === undefined ? undefined : params[field];
  return {
    "mcp-method": method,
    ...(typeof name === "string" ? { "mcp-name": encodeHeaderValue(name) } : {}),
  };
}
