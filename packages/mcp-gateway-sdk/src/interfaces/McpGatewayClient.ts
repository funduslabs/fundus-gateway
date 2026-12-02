import type { GatewayResource } from "./GatewayResource.ts";
import type { MeResource } from "./MeResource.ts";

/**
 * The client of the gateway API. Feature work adds one resource per
 * resource type of `docs/api.md` §3.
 */
export interface McpGatewayClient {
  /** The caller as the gateway sees it. */
  readonly me: MeResource;
  /** The gateway of the caller's tenant. */
  readonly gateway: GatewayResource;
}
