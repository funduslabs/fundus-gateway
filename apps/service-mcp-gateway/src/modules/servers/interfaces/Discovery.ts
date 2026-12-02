import type { UpstreamTool } from "@funduslabs/mcp-gateway-upstream";
import type { discoveryNextSteps } from "../serverConstants.ts";

/**
 * What a tool discovery of a server found: its tools, or that the server
 * wants a credential the gateway does not have yet and what provides it.
 */
export type Discovery =
  | { readonly kind: "discovered"; readonly tools: readonly UpstreamTool[] }
  | { readonly kind: "pending"; readonly nextStep: (typeof discoveryNextSteps)[number] };
