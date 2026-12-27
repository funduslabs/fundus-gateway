import type { IResult } from "@fundusstack/platform-sdk/core";
import type { IApiError } from "@fundusstack/platform-sdk/api";
import type { IGateway } from "./IGateway.ts";
import type { ICreateGatewayArgs } from "./ICreateGatewayArgs.ts";

/** The gateway of the caller's tenant, `/v1/gateway` (`mcp-gateway.manage_servers`). */
export interface IGatewayResource {
  /** `POST /v1/gateway`: provisions it; a tenant that has one gets a `409` `gateway_exists`. */
  readonly create: (options?: ICreateGatewayArgs) => Promise<IResult<IGateway, IApiError>>;
}
