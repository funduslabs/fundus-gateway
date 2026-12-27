import { type Context, createContext } from "react";
import type { IGatewayClientScope } from "../interfaces/IGatewayClientScope.ts";

/** The context `GatewayClientProvider` fills and the hooks read. */
export const gatewayClientContext: Context<IGatewayClientScope | undefined> = createContext<
  IGatewayClientScope | undefined
>(undefined);
