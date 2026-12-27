import { interpolate } from "@fundusstack/testing-sdk/steps";
import { forwardedHeadersOf } from "./forwardedHeadersOf.ts";
import { recordApiCall } from "./recordApiCall.ts";
import { sendToService } from "./sendToService.ts";
import type { GatewayWorld } from "../GatewayWorld.ts";
import type { GatewayRequestInput } from "../interfaces/GatewayRequestInput.ts";

/**
 * Sends a request straight to the scenario's gateway container (the shared
 * one unless a step started another), as the platform proxy or a probe
 * would (with a bearer token, the headers the proxy forwards), records it
 * (`recordApiCall`) and keeps the exchange.
 */
export async function sendToGateway(world: GatewayWorld, input: GatewayRequestInput): Promise<void> {
  const service = world.target ?? world.environment.service;
  const path = interpolate(input.path, world.values);
  const body = input.body === undefined ? undefined : interpolate(input.body, world.values);
  const headers = {
    ...(input.bearerToken === undefined
      ? {}
      : {
          authorization: `Bearer ${input.bearerToken}`,
          ...forwardedHeadersOf(world.fakePlatform, input.forwardedOrigin),
        }),
    ...(body === undefined ? {} : { "content-type": "application/vnd.api+json" }),
    ...Object.fromEntries(
      Object.entries(input.headers ?? {}).map(([name, value]) => [name, interpolate(value, world.values)]),
    ),
  };
  const request = {
    method: input.method,
    host: "127.0.0.1",
    path,
    headers,
    ...(body === undefined ? {} : { body }),
  };
  const response = await sendToService(world, { port: service.port, ...request });
  const operation = recordApiCall({ method: input.method, path, status: response.status });
  world.exchanges.push({ request, response, ...(operation === undefined ? {} : { operation }) });
}
