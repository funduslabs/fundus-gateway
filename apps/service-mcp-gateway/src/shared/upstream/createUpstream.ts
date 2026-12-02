import { createUpstreamClient, type UpstreamClient } from "@funduslabs/mcp-gateway-upstream";
import { createProtectedAddressGuard } from "@funduslabs/server";
import type { ApplicationContext } from "../interfaces/ApplicationContext.ts";
import { protectedHostsOf } from "./protectedHostsOf.ts";

/**
 * The client for upstream MCP servers and its address guard, from
 * `upstream` of the configuration: the gateway's own infrastructure is
 * resolved at start and every `addressRefresh`, and upstream requests wait
 * for the first resolution.
 */
export function createUpstream(
  input: Pick<
    ApplicationContext,
    "config" | "logger" | "build" | "database" | "valkey" | "erasureJournalDatabase"
  >,
): Pick<ApplicationContext, "upstream" | "upstreamGuard"> {
  const { upstream } = input.config;
  let client: UpstreamClient | undefined;
  const upstreamGuard = createProtectedAddressGuard({
    protectedHosts: protectedHostsOf(input),
    allowLoopback: upstream.allowLoopback,
    nat64Prefixes: upstream.nat64Prefixes,
    refreshIntervalMs: upstream.addressRefresh,
    onResolveFailed: (host, error) => {
      input.logger.warn("protected host not resolved", {
        host,
        reason: error instanceof Error ? error.message : String(error),
      });
    },
    onChanged: (addresses) => {
      input.logger.info("protected addresses changed", { count: addresses.length });
      // Connections opened under the old addresses must not outlive them.
      client?.refreshConnections().catch((error: unknown) => {
        input.logger.warn("upstream connections not refreshed", {
          reason: error instanceof Error ? error.message : String(error),
        });
      });
    },
  });
  client = createUpstreamClient({
    guard: (signal) => upstreamGuard.current(signal),
    allowHttp: upstream.allowHttp,
    clientInfo: { name: "fundus-mcp-gateway", version: input.build.version },
    defaults: { timeoutMs: upstream.timeout, maxResponseBytes: upstream.responseSizeLimit },
    maxima: { timeoutMs: upstream.maxTimeout, maxResponseBytes: upstream.maxResponseSizeLimit },
  });
  return { upstreamGuard, upstream: client };
}
