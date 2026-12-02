import type { McpForward } from "./McpForward.ts";
import type { McpOutcome } from "./McpOutcome.ts";
import type { McpRequestContext } from "./McpRequestContext.ts";

/**
 * Answers one method of the endpoint: its outcome at once, or, for a
 * request that goes upstream, the work that runs while the answer streams
 * to the client (`forward`).
 */
export type McpMethodHandler = (
  context: McpRequestContext,
) => Promise<McpOutcome | { readonly forward: McpForward }>;
