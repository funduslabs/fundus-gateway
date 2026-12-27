import type { IGatewayClient } from "./IGatewayClient.ts";
import type { IGatewayQueryScope } from "./IGatewayQueryScope.ts";

/** The gateway client the hooks use, and whose answers their cache holds. */
export interface IGatewayClientScope extends IGatewayQueryScope {
  /** A client with `moduleFetch(usePlatform().fetch)` in the console module. */
  readonly client: IGatewayClient;
}
