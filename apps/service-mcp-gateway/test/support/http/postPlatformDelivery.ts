import { signWebhook } from "@funduslabs/events-server";
import { sendHttpRequest } from "@funduslabs/testing";
import { recordApiCall } from "../../coverage/recordApiCall.ts";
import type { GatewayWorld } from "../GatewayWorld.ts";
import { testWebhookSecret } from "../testWebhookSecret.ts";

/** The path the platform delivers its events to. */
export const platformEventsPath = "/api/mcp-gateway/v1/webhooks/platform";

/** How a delivery of `postPlatformDelivery` departs from a correct one. */
export interface PlatformDeliveryInput {
  /** The body, as the platform sends it. */
  readonly body: string;
  /** `webhook-id`, the event id. */
  readonly webhookId: string;
  /** Sign with this secret; `null` sends no signature. */
  readonly secret?: string | null;
  /** `webhook-timestamp`; now by default. */
  readonly timestamp?: number;
  /** `Content-Type`; `application/json` by default. */
  readonly contentType?: string;
}

/**
 * Posts a delivery of a platform event to the gateway as the platform does
 * (Standard Webhooks, signed with the test secret), straight to the
 * service, records it for the API coverage gate and keeps the exchange.
 */
export async function postPlatformDelivery(world: GatewayWorld, input: PlatformDeliveryInput): Promise<void> {
  const service = world.target ?? world.environment.service;
  const timestamp = input.timestamp ?? Math.floor(Date.now() / 1000);
  const secret = input.secret === undefined ? testWebhookSecret : input.secret;
  const headers: Record<string, string> = {
    "content-type": input.contentType ?? "application/json",
    "webhook-id": input.webhookId,
    "webhook-timestamp": String(timestamp),
    ...(secret === null
      ? {}
      : { "webhook-signature": signWebhook({ secret, id: input.webhookId, timestamp, body: input.body }) }),
  };
  const request = { method: "POST", host: "127.0.0.1", path: platformEventsPath, headers, body: input.body };
  const response = await sendHttpRequest({ port: service.port, ...request });
  const operation = recordApiCall({ method: "POST", path: platformEventsPath, status: response.status });
  world.exchanges.push({ request, response, ...(operation === undefined ? {} : { operation }) });
}
