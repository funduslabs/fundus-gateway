import { type IHttpExchange, interpolate, sendHttpRequest } from "@fundusstack/testing-sdk/steps";
import { proxyRouteOf } from "./proxyRouteOf.ts";
import { recordApiCall } from "./recordApiCall.ts";
import type { GatewayWorld } from "../GatewayWorld.ts";
import type { ProxyCallInput } from "../interfaces/ProxyCallInput.ts";

/**
 * Sends a request of a principal through the platform's proxy
 * (`proxyRouteOf`), like `"alice" calls … on "mcp-gateway"` of
 * `@fundusstack/testing-sdk`, with headers of its own (the proxy forwards
 * them), records it (`recordApiCall`) unless the fake platform answered
 * itself, and returns the exchange. With `holdBack`, a request in the name
 * of an invented person of a demo arrives completely only once it settles.
 */
export async function sendThroughProxy(
  world: GatewayWorld,
  input: ProxyCallInput,
  holdBack?: Promise<void>,
): Promise<IHttpExchange> {
  const route = await proxyRouteOf(world, {
    name: input.name,
    method: input.method,
    ...(input.application === undefined ? {} : { application: input.application }),
  });
  const path = interpolate(input.path, world.values);
  const body = input.body === undefined ? undefined : interpolate(input.body, world.values);
  const headers: Record<string, string> = {
    ...route.headers,
    accept: "application/vnd.api+json",
    ...(body === undefined ? {} : { "content-type": "application/vnd.api+json" }),
  };
  for (const [name, value] of Object.entries(input.headers ?? {})) {
    headers[name.toLowerCase()] = interpolate(value, world.values);
  }
  const request = {
    method: input.method,
    host: input.host ?? route.host,
    path: `/api/mcp-gateway${path}`,
    headers,
    ...(body === undefined ? {} : { body }),
  };
  const send = route.send ?? sendHttpRequest;
  const response = await send({ port: route.port, ...request }, holdBack);
  const operation =
    response.headers["x-fundus-fake-platform-error"] === undefined
      ? recordApiCall({ method: input.method, path: `/api/mcp-gateway${path}`, status: response.status })
      : undefined;
  return { request, response, ...(operation === undefined ? {} : { operation }) };
}

/** Sends a request like `sendThroughProxy` and keeps the exchange as the scenario's last one. */
export async function callThroughProxy(world: GatewayWorld, input: ProxyCallInput): Promise<void> {
  world.exchanges.push(await sendThroughProxy(world, input));
}
