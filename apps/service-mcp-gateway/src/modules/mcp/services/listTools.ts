import { type IResult, ok } from "@fundusstack/core";
import { SCHEMA_TYPES } from "@fundusstack/mcp-gateway-authz";
import type { RequestError } from "@fundusstack/server";
import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";
import type { IMcpOutcome } from "../interfaces/IMcpOutcome.ts";
import type { IListedToolRow } from "../interfaces/IListedToolRow.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import { DISCOVERY_TTL_MS } from "../constants/DISCOVERY_TTL_MS.ts";
import { META_KEYS } from "../constants/META_KEYS.ts";
import { TOOLS_PAGE_BYTES } from "../constants/TOOLS_PAGE_BYTES.ts";
import { findListedTools } from "../repositories/findListedTools.ts";
import { admitCaller } from "./admitCaller.ts";
import { admissionRefusalOf } from "./admissionRefusalOf.ts";
import { evaluateForCaller } from "./evaluateForCaller.ts";
import { toolsCursorOf } from "./toolsCursorOf.ts";
import { toolsCursorPosition } from "./toolsCursorPosition.ts";

/** Members of a listed definition that are cache hints of the upstream list, not part of the tool. */
const CACHE_HINTS: readonly string[] = ["ttlMs", "cacheScope"];

/** `-32602` for a cursor this gateway did not issue. */
const INVALID_CURSOR: IJsonRpcErrorObject = {
  code: MCP_ERROR_CODES.invalidParams,
  message: "The cursor is not one this gateway issued; ask for the list without a cursor.",
  data: { reason: "invalid_cursor" },
};

/**
 * `tools/list`: the tools of the virtual server the caller may use,
 * served from the pinned catalog in PostgreSQL, never from a live
 * upstream list. Listed are the selected tools
 * whose pinned definition is approved, of `approved` servers, that the
 * caller is admitted to, which also leaves out a tool or server a kill
 * switch stopped, by SpiceDB's exclusion alone (`tool#admit`, or `tool#call` for a server not in
 * observe mode in PostgreSQL), under their stored exposed names;
 * that permission of every tool after the cursor and `gateway#admitted` are
 * one evaluation for the caller (`evaluateForCaller`), uncached and fully
 * consistent, so a list of a virtual server costs
 * one request to the authorisation API however many tools it selects, up
 * to 499;
 * a tool whose changed definition awaits approval is withheld.
 * A server whose last successful definition check is older than two
 * check intervals cannot vouch for its definitions (§4.4): its tools are
 * left out and the server is named in
 * `_meta["io.github.funduslabs/unavailableServers"]`, so one server that
 * does not answer never fails the list. Pages hold at most
 * `toolsPageBytes` of definitions, and at least one tool, by exposed
 * name; the cursor names the page's last tool. The page is read again
 * before it is sent, so nothing that stopped qualifying meanwhile is. The list is `private`, and its `ttlMs` ends no
 * later than the check interval or the time its servers still vouch for
 * the listed tools (§4.5).
 *
 * @param context - The MCP request's context with the message's cursor, virtual server, caller and configuration.
 * @returns The page of tools, a refusal of the caller or of an invalid cursor, or an error.
 */
export async function listTools(context: IMcpRequestContext): Promise<IResult<IMcpOutcome, RequestError>> {
  const cursor = context.message.params["cursor"];
  const after = cursor === undefined ? undefined : toolsCursorPosition(cursor);
  if (after === null) {
    const refusal = await admitCaller(context, context.message.method);
    return refusal.isOk ? ok({ error: refusal.value ?? INVALID_CURSOR }) : refusal;
  }
  const intervalMs = context.config.definitionChecks.interval;
  const found = await withTenantTransaction(context, async (transaction) =>
    ok(
      await findListedTools(transaction, {
        virtualServerId: context.virtualServer.id,
        staleAfterMs: 2 * intervalMs,
      }),
    ),
  );
  if (!found.isOk) return found;
  const rows = found.value;
  const unavailable = new Map<string, { readonly prefix: string; readonly name: string }>();
  for (const row of rows) {
    if (row.servingForMs === 0)
      unavailable.set(row.serverId, { prefix: row.serverPrefix, name: row.serverName });
  }
  // In code unit order, which the cursor's comparison uses, whatever the database's collation.
  const remaining = rows
    .filter((row) => after === undefined || row.exposedName > after)
    .toSorted((one, other) => (one.exposedName < other.exposedName ? -1 : 1));
  const evaluated = remaining.filter((row) => row.servingForMs > 0);
  // `tool#admit` where PostgreSQL has the server in observe mode, `tool#call` elsewhere, as a call
  // is decided: a server switched back to enforcing lists only granted tools at once.
  const evaluation = await evaluateForCaller(
    context,
    evaluated.map((row) => ({
      resource: `${SCHEMA_TYPES.tool}:${row.toolId}`,
      permission: row.isServerObserved ? "admit" : "call",
    })),
  );
  if (!evaluation.isOk) return evaluation;
  if (!evaluation.value.isAdmitted) {
    const refusal = await admissionRefusalOf(context, context.message.method);
    return refusal.isOk ? ok({ error: refusal.value }) : refusal;
  }
  const { results } = evaluation.value;
  const admitted = new Set(evaluated.filter((_, index) => results[index] === true).map((row) => row.toolId));
  const page: IListedToolRow[] = [];
  let bytes = 0;
  let hasMore = false;
  for (const row of remaining) {
    if (!admitted.has(row.toolId)) continue;
    if (page.length > 0 && bytes + row.definitionBytes > TOOLS_PAGE_BYTES) {
      hasMore = true;
      break;
    }
    page.push(row);
    bytes += row.definitionBytes;
  }
  // Read again for the page: a tool deselected, changed, of a server blocked (its status) or no longer
  // checked in time since the first read is withheld, and its time left counts from now.
  const reread = await withTenantTransaction(context, async (transaction) =>
    ok(
      await findListedTools(transaction, {
        virtualServerId: context.virtualServer.id,
        staleAfterMs: 2 * intervalMs,
        toolIds: page.map((row) => row.toolId),
        shouldReadDefinitions: true,
      }),
    ),
  );
  if (!reread.isOk) return reread;
  const listed = reread.value;
  const tools: Record<string, unknown>[] = [];
  let ttlMs = Math.min(DISCOVERY_TTL_MS, intervalMs);
  for (const row of listed.toSorted((one, other) => (one.exposedName < other.exposedName ? -1 : 1))) {
    if (row.definition === null || row.servingForMs === 0) continue;
    const tool = Object.fromEntries(
      Object.entries(row.definition).filter(([member]) => !CACHE_HINTS.includes(member)),
    );
    tools.push({ ...tool, name: row.exposedName });
    ttlMs = Math.min(ttlMs, row.servingForMs);
  }
  // The last tool of the planned page, which the caller is admitted to, never a withheld one.
  const last = page.at(-1);
  const nextCursor = hasMore && last !== undefined ? toolsCursorOf(last.exposedName) : undefined;
  return ok({
    result: {
      resultType: "complete",
      tools,
      ...(nextCursor === undefined ? {} : { nextCursor }),
      ttlMs,
      cacheScope: "private",
      ...(unavailable.size === 0
        ? {}
        : {
            _meta: {
              [META_KEYS.unavailableServers]: [...unavailable.values()].map((server) => ({
                ...server,
                reason: "server_unavailable",
              })),
            },
          }),
    },
  });
}
