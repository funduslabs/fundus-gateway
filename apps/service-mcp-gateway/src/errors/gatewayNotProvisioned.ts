import type { IRequestError } from "@fundusstack/server-sdk/http";

/**
 * `409` `gateway_not_provisioned`: the tenant's gateway, which servers point to, does not exist yet.
 *
 * @returns The `gateway_not_provisioned` request error, whose detail tells how to provision the gateway.
 */
export function gatewayNotProvisioned(): IRequestError {
  return {
    code: "gateway_not_provisioned",
    detail: "The gateway of this tenant is not provisioned yet: provision it with POST /v1/gateway first.",
  };
}
