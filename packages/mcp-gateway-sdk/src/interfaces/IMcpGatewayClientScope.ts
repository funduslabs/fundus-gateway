import type { IMcpGatewayClient } from "./IMcpGatewayClient.ts";
import type { IMcpGatewayQueryScope } from "./IMcpGatewayQueryScope.ts";

/** The gateway client the hooks use, and whose answers their cache holds. */
export interface IMcpGatewayClientScope extends IMcpGatewayQueryScope {
  /** A client with `moduleFetch(usePlatform().fetch)` in the console module. */
  readonly client: IMcpGatewayClient;
}
