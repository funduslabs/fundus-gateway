import { FundusError } from "@fundusstack/core";

/** `409` `gateway_exists`: the tenant's gateway is provisioned already. */
export function gatewayExists(): FundusError {
  return new FundusError("gateway_exists", "The gateway of this tenant is provisioned already.", {
    status: 409,
  });
}
