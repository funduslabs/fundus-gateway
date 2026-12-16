import { FundusError } from "@fundusstack/core";

/** `409` `gateway_not_provisioned`: the tenant's gateway, which servers point to, does not exist yet. */
export function gatewayNotProvisioned(): FundusError {
  return new FundusError(
    "gateway_not_provisioned",
    "The gateway of this tenant is not provisioned yet: provision it with POST /v1/gateway first.",
    { status: 409 },
  );
}
