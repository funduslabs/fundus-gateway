import type { FetchFunction } from "@fundusstack/api-client";
import type { GatewayTransport } from "./GatewayTransport.ts";

/** Input of `createMcpGatewayClient`. */
export interface McpGatewayClientInput {
  /**
   * The tenant origin the gateway is reached at (`https://acme.example.com`),
   * without a path; the SDK adds `/api/mcp-gateway/v1/…`. In a module, the
   * origin of the page (`location.origin`).
   */
  readonly tenantUrl: string;
  /** Where the requests' credential comes from. */
  readonly transport: GatewayTransport;
  /** `fetch` to use instead of the global one (bearer token transport only). */
  readonly fetch?: FetchFunction;
}
