import { type Context, createContext } from "react";
import type { IMcpGatewayClientScope } from "../interfaces/IMcpGatewayClientScope.ts";

/** The context `McpGatewayClientProvider` fills and the hooks read. */
export const mcpGatewayClientContext: Context<IMcpGatewayClientScope | undefined> = createContext<
  IMcpGatewayClientScope | undefined
>(undefined);
