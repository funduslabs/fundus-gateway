import { mcpErrorCodes } from "@funduslabs/mcp-gateway-contracts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { JsonRpcErrorObject } from "../interfaces/JsonRpcErrorObject.ts";
import type { McpRequestContext } from "../interfaces/McpRequestContext.ts";
import { discoveryTtlMs, metaKeys } from "../mcpConstants.ts";
import { findListedTools } from "../repositories/findListedTools.ts";

/** Members of a listed definition that are cache hints of the upstream list, not part of the tool (ADR 0013 §1). */
const CACHE_HINTS: readonly string[] = ["ttlMs", "cacheScope"];

/**
 * `tools/list`: the tools of the virtual server, served from the pinned
 * catalog in PostgreSQL, never from a live upstream list (ADR 0002 §4.2,
 * ADR 0016). Listed are the selected tools whose pinned definition is
 * approved, of `approved` servers, under their stored exposed names; a
 * tool whose changed definition awaits approval is withheld (ADR 0013).
 * A server whose last successful definition check is older than two
 * check intervals cannot vouch for its definitions (ADR 0002 §4.4): its
 * tools are left out and the server is named in
 * `_meta["io.github.funduslabs/unavailableServers"]`, so one server that
 * does not answer never fails the list. One page holds every tool (a
 * virtual server selects at most 500), so a `cursor` is never valid
 * (`-32602`). The list is `private`, its `ttlMs` at most the check
 * interval (§4.5). Filtering by permission (`tool#admit`) follows with
 * the authorisation in the call path.
 */
export async function listTools(
  context: McpRequestContext,
): Promise<{ readonly result: Readonly<Record<string, unknown>> } | { readonly error: JsonRpcErrorObject }> {
  if (context.message.params["cursor"] !== undefined) {
    return {
      error: {
        code: mcpErrorCodes.invalidParams,
        message: "The cursor is not one this gateway issued; ask for the list without a cursor.",
        data: { reason: "invalid_cursor" },
      },
    };
  }
  const intervalMs = context.config.definitionChecks.interval;
  const rows = await withTenantTransaction(context, (transaction) =>
    findListedTools(transaction, {
      virtualServerId: context.virtualServer.id,
      staleAfterMs: 2 * intervalMs,
    }),
  );
  const unavailable = new Map<string, { readonly prefix: string; readonly name: string }>();
  const tools: Record<string, unknown>[] = [];
  for (const row of rows) {
    if (!row.serving) {
      unavailable.set(row.serverId, { prefix: row.serverPrefix, name: row.serverName });
      continue;
    }
    const tool = Object.fromEntries(
      Object.entries(row.definition).filter(([member]) => !CACHE_HINTS.includes(member)),
    );
    tools.push({ ...tool, name: row.exposedName });
  }
  return {
    result: {
      resultType: "complete",
      tools,
      ttlMs: Math.min(discoveryTtlMs, intervalMs),
      cacheScope: "private",
      ...(unavailable.size === 0
        ? {}
        : {
            _meta: {
              [metaKeys.unavailableServers]: [...unavailable.values()].map((server) => ({
                ...server,
                reason: "server_unavailable",
              })),
            },
          }),
    },
  };
}
