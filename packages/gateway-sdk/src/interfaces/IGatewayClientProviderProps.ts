import type { ReactNode } from "react";
import type { IGatewayClientScope } from "./IGatewayClientScope.ts";

/** Props of `GatewayClientProvider`. */
export interface IGatewayClientProviderProps extends IGatewayClientScope {
  /** The components that use the hooks. */
  readonly children?: ReactNode;
}
