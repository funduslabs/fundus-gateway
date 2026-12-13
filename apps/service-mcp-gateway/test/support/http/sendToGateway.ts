import { interpolate, sendHttpRequest } from "@funduslabs/testing";
import { recordApiCall } from "../../coverage/recordApiCall.ts";
import type { GatewayWorld } from "../GatewayWorld.ts";
import type { GatewayRequestInput } from "../interfaces/GatewayRequestInput.ts";

/**
 * Sends a request straight to the scenario's gateway process (the shared
 * one unless a step started another), as the platform proxy or a probe
 * would, records it for the API coverage gate and keeps the exchange.
 */
export async function sendToGateway(world: GatewayWorld, input: GatewayRequestInput): Promise<void> {
  const service = world.target ?? world.environment.service;
  const path = interpolate(input.path, world.values);
  const body = input.body === undefined ? undefined : interpolate(input.body, world.values);
  const headers = {
    ...(input.bearerToken === undefined ? {} : { authorization: `Bearer ${input.bearerToken}` }),
    ...(body === undefined ? {} : { "content-type": "application/vnd.api+json" }),
  };
  const request = {
    method: input.method,
    host: "127.0.0.1",
    path,
    headers,
    ...(body === undefined ? {} : { body }),
  };
  const response = await sendHttpRequest({ port: service.port, ...request });
  const operation = recordApiCall({ method: input.method, path, status: response.status });
  world.exchanges.push({ request, response, ...(operation === undefined ? {} : { operation }) });
}
