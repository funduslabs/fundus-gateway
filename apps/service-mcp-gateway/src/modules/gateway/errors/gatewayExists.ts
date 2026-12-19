import type { RequestError } from "@fundusstack/server";

/**
 * `409` `gateway_exists`: the tenant's gateway is provisioned already.
 *
 * @returns The request error with its code and detail.
 */
export function gatewayExists(): RequestError {
  return {
    code: "gateway_exists",
    detail: "The gateway of this tenant is provisioned already.",
  };
}
