import type { Gateway } from "./Gateway.ts";
import type { CreateGatewayOptions } from "./CreateGatewayOptions.ts";

/** The gateway of the caller's tenant, `/v1/gateway` (`mcp_gateway.manage_servers`). */
export interface GatewayResource {
  /** `POST /v1/gateway`: provisions it; a tenant that has one gets a `409` `gateway_exists`. */
  readonly create: (options?: CreateGatewayOptions) => Promise<Gateway>;
}
