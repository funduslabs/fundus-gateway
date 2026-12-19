import type { RequestError } from "@fundusstack/server";

/** `409` `gateway_not_provisioned`: the tenant's gateway, which servers point to, does not exist yet. */
export function gatewayNotProvisioned(): RequestError {
  return {
    code: "gateway_not_provisioned",
    detail: "The gateway of this tenant is not provisioned yet: provision it with POST /v1/gateway first.",
  };
}
