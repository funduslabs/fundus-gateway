import { createContext } from "react";
import type { McpGatewayClientScope } from "../interfaces/McpGatewayClientScope.ts";

/** The context `McpGatewayClientProvider` fills and the hooks read. */
export const mcpGatewayClientContext = createContext<McpGatewayClientScope | undefined>(undefined);
