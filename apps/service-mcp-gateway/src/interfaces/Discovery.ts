import type { IUpstreamTool } from "@fundusstack/mcp-gateway-upstream";
import type { discoveryNextSteps } from "../constants/discoveryNextSteps.ts";

/**
 * What a tool discovery of a server found: its tools, or that the server
 * wants a credential the gateway does not have yet and what provides it.
 */
export type Discovery =
  | { readonly kind: "discovered"; readonly tools: readonly IUpstreamTool[] }
  | { readonly kind: "pending"; readonly nextStep: (typeof discoveryNextSteps)[number] };
