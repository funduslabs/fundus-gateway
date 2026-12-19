import type { ReactNode } from "react";
import type { IMcpGatewayClientScope } from "./IMcpGatewayClientScope.ts";

/** Props of `McpGatewayClientProvider`. */
export interface IMcpGatewayClientProviderProps extends IMcpGatewayClientScope {
  /** The components that use the hooks. */
  readonly children?: ReactNode;
}
