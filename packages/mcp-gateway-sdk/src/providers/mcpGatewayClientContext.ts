import { createContext } from "react";
import type { IMcpGatewayClientScope } from "../interfaces/IMcpGatewayClientScope.ts";

/** The context `McpGatewayClientProvider` fills and the hooks read. */
export const mcpGatewayClientContext = createContext<IMcpGatewayClientScope | undefined>(undefined);
