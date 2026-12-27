import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import { DISCOVERY_TTL_MS } from "../constants/DISCOVERY_TTL_MS.ts";
import { supportedProtocolVersions } from "../constants/supportedProtocolVersions.ts";
import type { IMcpOutcome } from "../interfaces/IMcpOutcome.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";

/**
 * `server/discover`: the virtual server's capabilities.
 * Only item types it contains and the endpoint serves are announced: tools
 * once `tools/list` is served and one of its tools is available; prompts,
 * resources and completion once the gateway stores them. No list change
 * notifications (`subscriptions/listen` is not offered); the cache hints
 * are the client's change signal (§4.5). The virtual server's description
 * is its `instructions`. `ttlMs` never exceeds the interval of the
 * definition checks.
 *
 * @param context - The MCP request's context with the virtual server and configuration.
 * @param servedMethods - The methods the endpoint serves.
 * @returns The discovery result; it never fails.
 */
export async function discoverServer(
  context: IMcpRequestContext,
  servedMethods: readonly string[],
): Promise<IResult<IMcpOutcome, never>> {
  const { attributes } = context.virtualServer;
  const capabilities: Record<string, unknown> = {};
  if (servedMethods.includes("tools/list") && attributes.tools.some((tool) => tool.isAvailable)) {
    capabilities["tools"] = {};
  }
  return ok({
    result: {
      resultType: "complete",
      supportedVersions: [...supportedProtocolVersions],
      capabilities,
      ...(attributes.description === "" ? {} : { instructions: attributes.description }),
      ttlMs: Math.min(DISCOVERY_TTL_MS, context.config.definitionChecks.interval),
      cacheScope: "private",
    },
  });
}
