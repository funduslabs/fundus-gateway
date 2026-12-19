import type { ApiError } from "@fundusstack/api-client";
import { err, type IResult, ok } from "@fundusstack/core";
import { jsonApi } from "./jsonApi.ts";
import type { IResourceAttributes } from "../interfaces/IResourceAttributes.ts";
import type { IGateway } from "../interfaces/IGateway.ts";

/** The operation `toGateway` reads, for errors. */
const OPERATION = "POST /v1/gateway";

/**
 * The gateway of a `gateways` resource object; anything else is a malformed answer.
 *
 * @param value - The resource object as the gateway answered it.
 * @returns The gateway, or `internal` (`502`) for a malformed answer.
 */
export function toGateway(value: unknown): IResult<IGateway, ApiError> {
  const gatewayResource = jsonApi.toResource<IResourceAttributes>(value, {
    operation: OPERATION,
    type: "gateways",
  });
  if (!gatewayResource.isOk) return gatewayResource;
  const gateway = gatewayResource.value;
  if (typeof gateway.createdAt !== "string" || Number.isNaN(Date.parse(gateway.createdAt))) {
    return err(jsonApi.malformedAnswer(OPERATION));
  }
  return ok({ id: gateway.id, createdAt: gateway.createdAt });
}
