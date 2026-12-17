import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "../http/jsonApi.ts";
import type { Gateway } from "../interfaces/Gateway.ts";

/** The operation `toGateway` reads, for errors. */
const operation = "POST /v1/gateway";

/** The gateway of a `gateways` resource object; anything else is a malformed answer. */
export function toGateway(value: unknown): IResult<Gateway, ApiError> {
  const gatewayResource = jsonApi.toResource<Record<string, unknown>>(value, { operation, type: "gateways" });
  if (!gatewayResource.isOk) return gatewayResource;
  const gateway = gatewayResource.value;
  if (typeof gateway.createdAt !== "string" || Number.isNaN(Date.parse(gateway.createdAt))) {
    return err(jsonApi.malformedAnswer(operation));
  }
  return ok({ id: gateway.id as string, createdAt: gateway.createdAt });
}
