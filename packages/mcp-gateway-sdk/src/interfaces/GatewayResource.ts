import type { IResult } from "@fundusstack/core";
import type { ApiError } from "@fundusstack/api-client";
import type { Gateway } from "./Gateway.ts";
import type { CreateGatewayOptions } from "./CreateGatewayOptions.ts";

/** The gateway of the caller's tenant, `/v1/gateway` (`mcp-gateway.manage_servers`). */
export interface GatewayResource {
  /** `POST /v1/gateway`: provisions it; a tenant that has one gets a `409` `gateway_exists`. */
  readonly create: (options?: CreateGatewayOptions) => Promise<IResult<Gateway, ApiError>>;
}
