import { jsonApi } from "../http/jsonApi.ts";
import type { Gateway } from "../interfaces/Gateway.ts";

/** The operation `toGateway` reads, for errors. */
const operation = "POST /v1/gateway";

/** The gateway of a `gateways` resource object; anything else is a malformed answer. */
export function toGateway(value: unknown): Gateway {
  const gateway = jsonApi.toResource<Record<string, unknown>>(value, { operation, type: "gateways" });
  if (typeof gateway.createdAt !== "string" || Number.isNaN(Date.parse(gateway.createdAt))) {
    throw jsonApi.malformedAnswer(operation);
  }
  return { id: gateway.id as string, createdAt: gateway.createdAt };
}
