import { FundusError } from "@fundusstack/core";
import { useContext } from "react";
import type { McpGatewayClientScope } from "./interfaces/McpGatewayClientScope.ts";
import { mcpGatewayClientContext } from "./mcpGatewayClientContext.ts";

/** The client, tenant and principal of the nearest `McpGatewayClientProvider`. */
export function useMcpGatewayClient(): McpGatewayClientScope {
  const scope = useContext(mcpGatewayClientContext);
  if (scope === undefined) {
    throw new FundusError("internal", "The gateway hooks need a McpGatewayClientProvider above them.");
  }
  return scope;
}
