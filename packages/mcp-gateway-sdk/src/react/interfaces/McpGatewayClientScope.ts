import type { McpGatewayClient } from "../../interfaces/McpGatewayClient.ts";
import type { McpGatewayQueryScope } from "./McpGatewayQueryScope.ts";

/** The gateway client the hooks use, and whose answers their cache holds. */
export interface McpGatewayClientScope extends McpGatewayQueryScope {
  /** A client with `moduleFetch(usePlatform().fetch)` in the console module. */
  readonly client: McpGatewayClient;
}
