import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import { SCHEMA_TYPES } from "../../../constants/SCHEMA_TYPES.ts";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { MCP_ERROR_CODES } from "../../../constants/MCP_ERROR_CODES.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IJsonRpcErrorObject } from "../../../interfaces/IJsonRpcErrorObject.ts";
import type { IMcpOutcome } from "../interfaces/IMcpOutcome.ts";
import type { IListedToolRow } from "../interfaces/IListedToolRow.ts";
import type { IMcpRequestContext } from "../interfaces/IMcpRequestContext.ts";
import { TOOLS_PAGE_BYTES } from "../constants/TOOLS_PAGE_BYTES.ts";
import { findListedTools } from "../repositories/findListedTools.ts";
import { admitCaller } from "./admitCaller.ts";
import { admissionRefusalOf } from "./admissionRefusalOf.ts";
import { evaluateForCaller } from "./evaluateForCaller.ts";
import { toolsCursorPosition } from "./toolsCursorPosition.ts";
import { toolsListResultOf } from "./toolsListResultOf.ts";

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
export async function listTools(context: IMcpRequestContext): Promise<IResult<IMcpOutcome, IRequestError>> {
  const cursor = context.message.params["cursor"];
  const after = cursor === undefined ? undefined : toolsCursorPosition(cursor);
  if (after === null) {
    const refusal = await admitCaller(context, context.message.method);
    return refusal.isOk ? ok({ error: refusal.value ?? INVALID_CURSOR }) : refusal;
  }
  const found = await readListedTools(context);
  if (!found.isOk) return found;
  const rows = found.value;
  // In code unit order, which the cursor's comparison uses, whatever the database's collation.
  const remaining = rows
    .filter((row) => after === undefined || row.exposedName > after)
    .toSorted((one, other) => (one.exposedName < other.exposedName ? -1 : 1));
  const admitted = await admittedToolIdsOf(context, remaining);
  if (!admitted.isOk) return admitted;
  if ("error" in admitted.value) return ok(admitted.value);
  const { page, hasMore } = pageOf(remaining, admitted.value.toolIds);
  // Read again for the page: a tool deselected, changed, of a server blocked (its status) or no longer
  // checked in time since the first read is withheld, and its time left counts from now.
  const reread = await readListedTools(
    context,
    page.map((row) => row.toolId),
  );
  if (!reread.isOk) return reread;
  const intervalMs = context.config.definitionChecks.interval;
  const unavailable = unavailableServersOf(rows);
  return ok({ result: toolsListResultOf({ listed: reread.value, page, hasMore, unavailable, intervalMs }) });
}

/**
 * The tools of the virtual server that `tools/list` may list, in a transaction of their own.
 *
 * @param context - The MCP request's context with the virtual server and configuration.
 * @param toolIds - The tools of the page, whose definitions are read too; all tools without definitions when undefined.
 * @returns The listed tool rows, or an error of the transaction.
 */
function readListedTools(
  context: IMcpRequestContext,
  toolIds?: readonly string[],
): Promise<IResult<readonly IListedToolRow[], IRequestError>> {
  return withTenantTransaction(context, async (transaction) =>
    ok(
      await findListedTools(transaction, {
        virtualServerId: context.virtualServer.id,
        staleAfterMs: 2 * context.config.definitionChecks.interval,
        ...(toolIds === undefined ? {} : { toolIds, shouldReadDefinitions: true }),
      }),
    ),
  );
}

/**
 * The servers whose last full listing is too old to vouch for their tools, by ID.
 *
 * @param rows - The listed tool rows.
 * @returns The unavailable servers' prefixes and names.
 */
function unavailableServersOf(
  rows: readonly IListedToolRow[],
): ReadonlyMap<string, { readonly prefix: string; readonly name: string }> {
  return new Map(
    rows
      .filter((row) => row.servingForMs === 0)
      .map((row) => [row.serverId, { prefix: row.serverPrefix, name: row.serverName }]),
  );
}

/**
 * The tools after the cursor that the caller is admitted to, in one evaluation with `gateway#admitted`.
 *
 * @param context - The MCP request's context with the caller.
 * @param remaining - The tools after the cursor, in exposed name order.
 * @returns The admitted tool IDs, the caller's refusal, or an error when SpiceDB could not be asked.
 */
async function admittedToolIdsOf(
  context: IMcpRequestContext,
  remaining: readonly IListedToolRow[],
): Promise<
  IResult<{ readonly toolIds: ReadonlySet<string> } | { readonly error: IJsonRpcErrorObject }, IRequestError>
> {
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
  return ok({
    toolIds: new Set(evaluated.filter((_, index) => results[index] === true).map((row) => row.toolId)),
  });
}

/**
 * The page of admitted tools: at most `toolsPageBytes` of definitions, and at least one tool.
 *
 * @param remaining - The tools after the cursor, in exposed name order.
 * @param admitted - The IDs of the tools the caller is admitted to.
 * @returns The page and whether more admitted tools follow it.
 */
function pageOf(
  remaining: readonly IListedToolRow[],
  admitted: ReadonlySet<string>,
): { readonly page: readonly IListedToolRow[]; readonly hasMore: boolean } {
  const page: IListedToolRow[] = [];
  let bytes = 0;
  for (const row of remaining) {
    if (!admitted.has(row.toolId)) continue;
    if (page.length > 0 && bytes + row.definitionBytes > TOOLS_PAGE_BYTES) return { page, hasMore: true };
    page.push(row);
    bytes += row.definitionBytes;
  }
  return { page, hasMore: false };
}
