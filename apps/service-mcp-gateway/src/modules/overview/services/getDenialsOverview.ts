import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IOperationResult } from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IAuditTimeRange } from "../../../interfaces/IAuditTimeRange.ts";
import type { IDenialCounts } from "../../../interfaces/IDenialCounts.ts";
import { auditTimeRangeOf } from "../../../services/auditTimeRangeOf.ts";
import { defaultOverviewRangeMs } from "../constants/defaultOverviewRangeMs.ts";
import { MAX_DENIALS_RANGE_DAYS } from "../constants/MAX_DENIALS_RANGE_DAYS.ts";
import { OVERVIEW_TOP_COUNT } from "../constants/OVERVIEW_TOP_COUNT.ts";
import type { denialsOverviewsDocumentSchema } from "../schemas/denialsOverviewsDocumentSchema.ts";
import type { overviewRangeQuerySchema } from "../schemas/overviewRangeQuerySchema.ts";

/**
 * Counts the denials of the range and, for a caller who may read servers,
 * reads the names of the top servers and tools.
 *
 * @param context - The request, with the overview's dependencies.
 * @param range - The time range.
 * @param isNamed - Whether server and tool names are shown.
 * @returns The counts and the names, or the error of the transaction.
 */
async function readDenials(context: IRequestContext, range: IAuditTimeRange, isNamed: boolean) {
  return withTenantTransaction(context, async (transaction) => {
    const counts = await context.overview.countDenials(transaction, {
      ...range,
      limit: OVERVIEW_TOP_COUNT + 1,
    });
    if (!isNamed)
      return ok({
        counted: counts,
        serverNames: new Map<string, string>(),
        toolNames: new Map<string, string>(),
      });
    const tools = counts.byTool.slice(0, OVERVIEW_TOP_COUNT);
    const serverIds = [...counts.byServer.slice(0, OVERVIEW_TOP_COUNT), ...tools].map(
      (group) => group.serverId,
    );
    return ok({
      counted: counts,
      serverNames: await context.overview.findServerNames(transaction, [...new Set(serverIds)]),
      toolNames: await context.overview.findToolNames(
        transaction,
        tools.map((group) => group.toolId),
      ),
    });
  });
}

/**
 * The attributes of the `denials-overviews` document: the totals, the reasons, and the top servers and tools.
 *
 * @param range - The time range.
 * @param counted - The denial counts.
 * @param names - The names of servers and tools, empty for a caller who may not read servers.
 * @returns The document's attributes.
 */
function attributesOf(
  range: IAuditTimeRange,
  counted: IDenialCounts,
  names: {
    readonly serverNames: ReadonlyMap<string, string>;
    readonly toolNames: ReadonlyMap<string, string>;
  },
): z.input<typeof denialsOverviewsDocumentSchema>["data"]["attributes"] {
  const { totals } = counted;
  const { serverNames, toolNames } = names;
  return {
    from: range.from.toISOString(),
    to: range.to.toISOString(),
    calls: totals.calls,
    people: totals.people,
    tools: totals.tools,
    servers: totals.servers,
    byReason: [...counted.byReason],
    byServer: counted.byServer.slice(0, OVERVIEW_TOP_COUNT).map((group) => ({
      serverId: group.serverId,
      serverName: serverNames.get(group.serverId) ?? null,
      calls: group.calls,
      people: group.people,
    })),
    byTool: counted.byTool.slice(0, OVERVIEW_TOP_COUNT).map((group) => ({
      toolId: group.toolId,
      toolName: toolNames.get(group.toolId) ?? null,
      serverId: group.serverId,
      serverName: serverNames.get(group.serverId) ?? null,
      calls: group.calls,
      people: group.people,
    })),
    hasMoreServers: counted.byServer.length > OVERVIEW_TOP_COUNT,
    hasMoreTools: counted.byTool.length > OVERVIEW_TOP_COUNT,
  };
}

/**
 * `getDenialsOverview`: "What was blocked?". The denied
 * calls of a time range from the audit records: the totals, and per
 * reason, per server and per tool, most calls first, the top ten servers
 * and tools. Needs `mcp-gateway.read_audit` (`403` without).
 * Callers are counted by pseudonym, never named; server and tool names
 * are shown to callers who may read servers (.docs/api.md rule 4), `null`
 * otherwise and for a removed one.
 *
 * @param context - The request, with the caller whose permissions are checked and the overview's dependencies.
 * @param query - The parsed query with the optional `filter[from]` and `filter[to]` of the time range.
 * @returns The `200` result with the tenant's `denials-overviews` document, or the `400`, `403` or read error.
 */
export async function getDenialsOverview(
  context: IRequestContext,
  query: z.output<typeof overviewRangeQuerySchema>,
): Promise<IResult<IOperationResult, IRequestError>> {
  const ranged = auditTimeRangeOf(query, {
    defaultMs: defaultOverviewRangeMs,
    maxDays: MAX_DENIALS_RANGE_DAYS,
  });
  if (!ranged.isOk) return ranged;
  const range = ranged.value;
  const permitted = await requireTenantPermission(context, PERMISSIONS.readAudit);
  if (!permitted.isOk) return permitted;
  const serversReadable = await context.overview.canReadServers(context);
  if (!serversReadable.isOk) return serversReadable;
  const named = serversReadable.value;
  const read = await readDenials(context, range, named);
  if (!read.isOk) return read;
  const { counted, ...names } = read.value;
  const document: z.input<typeof denialsOverviewsDocumentSchema> = {
    data: {
      type: "denials-overviews",
      id: context.caller.tenantId,
      attributes: attributesOf(range, counted, names),
    },
  };
  return ok({ status: 200, document });
}
