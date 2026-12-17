import { err, type IError, type IResult, ok } from "@fundusstack/core";
import { createUpstreamClient, type UpstreamClient } from "@fundusstack/mcp-gateway-upstream";
import { createProtectedAddressGuard } from "@fundusstack/server";
import type { ApplicationContext } from "../interfaces/ApplicationContext.ts";
import { protectedHostsOf } from "./protectedHostsOf.ts";
import { errorFieldsOf } from "../telemetry/errorFieldsOf.ts";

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
): IResult<Pick<ApplicationContext, "upstream" | "upstreamGuard">, IError> {
  const { upstream } = input.config;
  let client: UpstreamClient | undefined;
  const guarded = createProtectedAddressGuard({
    protectedHosts: protectedHostsOf(input),
    allowLoopback: upstream.allowLoopback,
    nat64Prefixes: upstream.nat64Prefixes,
    refreshIntervalMs: upstream.addressRefresh,
    onResolveFailed: (_host, error) => {
      // The host is configuration, which no log entry names.
      input.logger.warn("protected host not resolved", errorFieldsOf(error));
    },
    onChanged: (addresses) => {
      input.logger.info("protected addresses changed", { count: addresses.length });
      // Connections opened under the old addresses must not outlive them.
      void client?.refreshConnections().then((refreshed) => {
        if (!refreshed.isOk)
          input.logger.warn("upstream connections not refreshed", errorFieldsOf(refreshed.error));
      });
    },
  });
  if (!guarded.isOk) return guarded;
  const upstreamGuard = guarded.value;
  const created = createUpstreamClient({
    guard: (signal) => upstreamGuard.current(signal),
    allowHttp: upstream.allowHttp,
    clientInfo: { name: "fundus-mcp-gateway", version: input.build.version },
    defaults: { timeoutMs: upstream.timeout, maxResponseBytes: upstream.responseSizeLimit },
    maxima: { timeoutMs: upstream.maxTimeout, maxResponseBytes: upstream.maxResponseSizeLimit },
  });
  if (!created.isOk) return err(created.error);
  client = created.value;
  return ok({ upstreamGuard, upstream: client });
}
