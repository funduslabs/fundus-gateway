import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { OperationResult } from "@fundusstack/server";
import type { z } from "zod";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { RequestContext } from "../../../interfaces/RequestContext.ts";
import { auditTimeRangeOf } from "../../audit/services/auditTimeRangeOf.ts";
import { countDenials } from "../../audit/repositories/countDenials.ts";
import { canReadServers } from "../../servers/services/canReadServers.ts";
import { findServerNames } from "../../servers/repositories/findServerNames.ts";
import { findToolNames } from "../../servers/repositories/findToolNames.ts";
import { defaultOverviewRangeMs } from "../constants/defaultOverviewRangeMs.ts";
import { maxDenialsRangeDays } from "../constants/maxDenialsRangeDays.ts";
import { overviewTopCount } from "../constants/overviewTopCount.ts";
import type { denialsOverviewsDocumentSchema } from "../schemas/denialsOverviewsDocumentSchema.ts";
import type { overviewRangeQuerySchema } from "../schemas/overviewRangeQuerySchema.ts";

/**
 * `getDenialsOverview`: "What was blocked?". The denied
 * calls of a time range from the audit records: the totals, and per
 * reason, per server and per tool, most calls first, the top ten servers
 * and tools. Needs `mcp-gateway.read_audit` (`403` without).
 * Callers are counted by pseudonym, never named; server and tool names
 * are shown to callers who may read servers (.docs/api.md rule 4), `null`
 * otherwise and for a removed one.
 */
export async function getDenialsOverview(
  context: RequestContext,
  query: z.output<typeof overviewRangeQuerySchema>,
): Promise<IResult<OperationResult, RequestError>> {
  const ranged = auditTimeRangeOf(query, { defaultMs: defaultOverviewRangeMs, maxDays: maxDenialsRangeDays });
  if (!ranged.isOk) return ranged;
  const range = ranged.value;
  const permitted = await requireTenantPermission(context, permissions.readAudit);
  if (!permitted.isOk) return permitted;
  const serversReadable = await canReadServers(context);
  if (!serversReadable.isOk) return serversReadable;
  const named = serversReadable.value;
  const read = await withTenantTransaction(context, async (transaction) => {
    const counts = await countDenials(transaction, { ...range, limit: overviewTopCount + 1 });
    if (!named)
      return ok({
        counted: counts,
        serverNames: new Map<string, string>(),
        toolNames: new Map<string, string>(),
      });
    const tools = counts.byTool.slice(0, overviewTopCount);
    const serverIds = [...counts.byServer.slice(0, overviewTopCount), ...tools].map(
      (group) => group.serverId,
    );
    return ok({
      counted: counts,
      serverNames: await findServerNames(transaction, [...new Set(serverIds)]),
      toolNames: await findToolNames(
        transaction,
        tools.map((group) => group.toolId),
      ),
    });
  });
  if (!read.isOk) return read;
  const { counted, serverNames, toolNames } = read.value;
  const { totals } = counted;
  const document: z.input<typeof denialsOverviewsDocumentSchema> = {
    data: {
      type: "denials-overviews",
      id: context.caller.tenantId,
      attributes: {
        from: range.from.toISOString(),
        to: range.to.toISOString(),
        calls: totals.calls,
        people: totals.people,
        tools: totals.tools,
        servers: totals.servers,
        byReason: [...counted.byReason],
        byServer: counted.byServer.slice(0, overviewTopCount).map((group) => ({
          serverId: group.serverId,
          serverName: serverNames.get(group.serverId) ?? null,
          calls: group.calls,
          people: group.people,
        })),
        byTool: counted.byTool.slice(0, overviewTopCount).map((group) => ({
          toolId: group.toolId,
          toolName: toolNames.get(group.toolId) ?? null,
          serverId: group.serverId,
          serverName: serverNames.get(group.serverId) ?? null,
          calls: group.calls,
          people: group.people,
        })),
        truncated: {
          servers: counted.byServer.length > overviewTopCount,
          tools: counted.byTool.length > overviewTopCount,
        },
      },
    },
  };
  return ok({ status: 200, document });
}
