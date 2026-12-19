import { type IResult, ok } from "@fundusstack/core";
import { discoveryTtlMs } from "../constants/discoveryTtlMs.ts";
import { supportedProtocolVersions } from "../constants/supportedProtocolVersions.ts";
import type { McpOutcome } from "../interfaces/McpOutcome.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";

/**
 * `server/discover`: the virtual server's capabilities.
 * Only item types it contains and the endpoint serves are announced: tools
 * once `tools/list` is served and one of its tools is available; prompts,
 * resources and completion once the gateway stores them. No list change
 * notifications (`subscriptions/listen` is not offered); the cache hints
 * are the client's change signal (§4.5). The virtual server's description
 * is its `instructions`. `ttlMs` never exceeds the interval of the
 * definition checks.
 */
export async function discoverServer(
  context: McpRequestContext,
  servedMethods: readonly string[],
): Promise<IResult<McpOutcome, never>> {
  const { attributes } = context.virtualServer;
  const capabilities: Record<string, unknown> = {};
  if (servedMethods.includes("tools/list") && attributes.tools.some((tool) => tool.available)) {
    capabilities["tools"] = {};
  }
  return ok({
    result: {
      resultType: "complete",
      supportedVersions: [...supportedProtocolVersions],
      capabilities,
      ...(attributes.description === "" ? {} : { instructions: attributes.description }),
      ttlMs: Math.min(discoveryTtlMs, context.config.definitionChecks.interval),
      cacheScope: "private",
    },
  });
}
