import { interpolate, sendHttpRequest } from "@fundusstack/testing-sdk/steps";
import { encodeHeaderValue } from "./encodeHeaderValue.ts";
import { forwardedHeadersOf } from "./forwardedHeadersOf.ts";
import { proxyRouteOf } from "./proxyRouteOf.ts";
import { recordApiCall } from "./recordApiCall.ts";
import { sendTimedHttpRequest } from "./sendTimedHttpRequest.ts";
import type { GatewayWorld } from "../GatewayWorld.ts";
import type { McpSendInput } from "../interfaces/McpSendInput.ts";
import { protocolVersion } from "../protocolVersion.ts";
import { requirePrincipal } from "../requirePrincipal.ts";

/** The methods whose item `Mcp-Name` repeats, and the parameter it mirrors. */
const NAMED: Readonly<Record<string, string>> = {
  "tools/call": "name",
  "prompts/get": "name",
  "resources/read": "uri",
};

/**
 * Sends an MCP message through the platform's proxy as a client of
 * MCP 2026-07-28 would, by `proxyRouteOf`: `Accept` with both media types, `application/json`,
 * `MCP-Protocol-Version`, and `Mcp-Method` and `Mcp-Name` taken from the
 * body when it has them; `headers` replace and `without` drop any of them.
 * `{tenantOrigin}` is the origin the scenario's requests reach the
 * platform at. With `direct`, the message goes to the gateway container with
 * a product JWT, as if the proxy had admitted it, to `service` if given. Records the call
 * (`recordApiCall`) unless the fake platform answered itself, and keeps
 * the exchange and when its response began and ended (`lastTiming`).
 * `signal` closes the request as a client that goes away; nothing is kept
 * then.
 */
export async function sendMcpMessage(world: GatewayWorld, input: McpSendInput): Promise<void> {
  const route = await proxyRouteOf(world, {
    name: input.name,
    method: "POST",
    ...(input.application === undefined ? {} : { application: input.application }),
  });
  const path = interpolate(input.path, world.values);
  const body = interpolate(input.body, world.values);
  const headers: Record<string, string> = {
    ...route.headers,
    accept: "application/json, text/event-stream",
    "content-type": "application/json",
    "mcp-protocol-version": protocolVersion,
    ...derivedHeadersOf(body),
  };
  for (const [name, value] of Object.entries(input.headers ?? {})) {
    headers[name.toLowerCase()] = interpolate(value, world.values);
  }
  for (const name of input.without ?? []) delete headers[name.toLowerCase()];
  if (input.direct === true) {
    const { fakePlatform } = world;
    const principal = requirePrincipal(world, input.name);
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
    host: route.host,
    path: `/api/gateway${path}`,
    headers,
    body,
  };
  if (route.send !== undefined) {
    const response = await route.send({ port: route.port, ...request }, input.holdBack);
    const operation = recordApiCall({ method: "POST", path: request.path, status: response.status });
    world.exchanges.push({ request, response, ...(operation === undefined ? {} : { operation }) });
    return;
  }
  let timed;
  try {
    timed = await sendTimedHttpRequest({
      port: route.port,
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
      ? recordApiCall({ method: "POST", path: `/api/gateway${path}`, status: response.status })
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
  const { method } = message;
  if (typeof method !== "string") return {};
  const params = (message as { params?: Record<string, unknown> }).params ?? {};
  const field = NAMED[method];
  const name = field === undefined ? undefined : params[field];
  return {
    "mcp-method": method,
    ...(typeof name === "string" ? { "mcp-name": encodeHeaderValue(name) } : {}),
  };
}
