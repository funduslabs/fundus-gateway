import type { IFetchFunction } from "@fundusstack/platform-sdk/api";
import type { IGatewayTransport } from "./IGatewayTransport.ts";

/** Input of `createMcpGatewayClient`. */
export interface ICreateMcpGatewayClientArgs {
  /**
   * The tenant origin the gateway is reached at (`https://acme.example.com`),
   * without a path; the SDK adds `/api/mcp-gateway/v1/…`. In a module, the
   * origin of the page (`location.origin`).
   */
  readonly tenantUrl: string;
  /** Where the requests' credential comes from. */
  readonly transport: IGatewayTransport;
  /** `fetch` to use instead of the global one (bearer token transport only). */
  readonly fetch?: IFetchFunction;
}
