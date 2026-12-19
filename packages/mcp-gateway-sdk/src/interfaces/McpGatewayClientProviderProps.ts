import type { ReactNode } from "react";
import type { McpGatewayClientScope } from "./McpGatewayClientScope.ts";

/** Props of `McpGatewayClientProvider`. */
export interface McpGatewayClientProviderProps extends McpGatewayClientScope {
  /** The components that use the hooks. */
  readonly children?: ReactNode;
}
