import type { IUpstreamTool } from "@fundusstack/mcp-gateway-upstream";
import type { DISCOVERY_NEXT_STEPS } from "../constants/DISCOVERY_NEXT_STEPS.ts";

/**
 * What a tool discovery of a server found: its tools, or that the server
 * wants a credential the gateway does not have yet and what provides it.
 */
export type IDiscovery =
  | { readonly kind: "discovered"; readonly tools: readonly IUpstreamTool[] }
  | { readonly kind: "pending"; readonly nextStep: (typeof DISCOVERY_NEXT_STEPS)[number] };
