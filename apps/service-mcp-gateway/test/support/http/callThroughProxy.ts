import { createUuidV7 } from "@fundusstack/core";
import { type IHttpExchange, interpolate, sendHttpRequest } from "@fundusstack/testing";
import { recordApiCall } from "./recordApiCall.ts";
import type { GatewayWorld } from "../GatewayWorld.ts";
import type { ProxyCallInput } from "../interfaces/ProxyCallInput.ts";
import { requirePrincipal } from "../requirePrincipal.ts";

/**
 * Sends a request of a principal through the fake platform's proxy, like
 * `"alice" calls … on "mcp-gateway"` of `@fundusstack/testing`, with headers
 * of its own (the proxy forwards them), records it
 * (`recordApiCall`) unless the fake platform answered itself, and returns the exchange.
 * `{tenantOrigin}` is the origin the request reaches the fake platform at.
 */
export async function sendThroughProxy(world: GatewayWorld, input: ProxyCallInput): Promise<IHttpExchange> {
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
  const body = input.body === undefined ? undefined : interpolate(input.body, world.values);
  const headers: Record<string, string> = {
    authorization: `Bearer ${token}`,
    accept: "application/vnd.api+json",
    ...(body === undefined ? {} : { "content-type": "application/vnd.api+json" }),
  };
  for (const [name, value] of Object.entries(input.headers ?? {})) {
    headers[name.toLowerCase()] = interpolate(value, world.values);
  }
  const request = {
    method: input.method,
    host: new URL(fakePlatform.url).host,
    path: `/api/${fakePlatform.productSlug}${path}`,
    headers,
    ...(body === undefined ? {} : { body }),
  };
  const response = await sendHttpRequest({ port: fakePlatform.port, ...request });
  const operation =
    response.headers["x-fundus-fake-platform-error"] === undefined
      ? recordApiCall({
          method: input.method,
          path: fakePlatform.productPathOf(path),
          status: response.status,
        })
      : undefined;
  return { request, response, ...(operation === undefined ? {} : { operation }) };
}

/** Sends a request like `sendThroughProxy` and keeps the exchange as the scenario's last one. */
export async function callThroughProxy(world: GatewayWorld, input: ProxyCallInput): Promise<void> {
  world.exchanges.push(await sendThroughProxy(world, input));
}
