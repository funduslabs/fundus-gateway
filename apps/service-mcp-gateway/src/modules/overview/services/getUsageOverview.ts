import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { OperationResult } from "@fundusstack/server";
import type { z } from "zod";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { auditTimeRangeOf } from "../../../services/auditTimeRangeOf.ts";
import { defaultOverviewRangeMs } from "../constants/defaultOverviewRangeMs.ts";
import { MAX_USAGE_RANGE_DAYS } from "../constants/MAX_USAGE_RANGE_DAYS.ts";
import { OVERVIEW_TOP_COUNT } from "../constants/OVERVIEW_TOP_COUNT.ts";
import type { overviewRangeQuerySchema } from "../schemas/overviewRangeQuerySchema.ts";
import type { usageOverviewsDocumentSchema } from "../schemas/usageOverviewsDocumentSchema.ts";

/**
 * `getUsageOverview`: "Which clients access which systems?". The calls of a time range from the audit records: the totals, and
 * per server and per virtual server (what an MCP client connects to), most
 * calls first, the top ten of each, with how many were denied and how many
 * observe mode let through. Never per client. Needs
 * `mcp-gateway.read_audit` (`403` without). Server names are shown to
 * callers who may read servers, virtual server names to those who may
 * read virtual servers (.docs/api.md rule 4), `null` otherwise.
 *
 * @param context - The request, with the caller whose permissions are checked and the overview's dependencies.
 * @param query - The parsed query with the optional `filter[from]` and `filter[to]` of the time range.
 * @returns The `200` result with the tenant's `usage-overviews` document, or the `400`, `403` or read error.
 */
export async function getUsageOverview(
  context: IRequestContext,
  query: z.output<typeof overviewRangeQuerySchema>,
): Promise<IResult<OperationResult, RequestError>> {
  const ranged = auditTimeRangeOf(query, {
    defaultMs: defaultOverviewRangeMs,
    maxDays: MAX_USAGE_RANGE_DAYS,
  });
  if (!ranged.isOk) return ranged;
  const range = ranged.value;
  const permitted = await requireTenantPermission(context, PERMISSIONS.readAudit);
  if (!permitted.isOk) return permitted;
  const [serversReadable, virtualServersManaged] = await Promise.all([
    context.overview.canReadServers(context),
    context.overview.canManageVirtualServers(context),
  ]);
  if (!serversReadable.isOk) return serversReadable;
  if (!virtualServersManaged.isOk) return virtualServersManaged;
  const serversNamed = serversReadable.value;
  const virtualServersNamed = virtualServersManaged.value;
  const read = await withTenantTransaction(context, async (transaction) => {
    const counts = await context.overview.countUsage(transaction, {
      ...range,
      limit: OVERVIEW_TOP_COUNT + 1,
    });
    const servers = counts.byServer.slice(0, OVERVIEW_TOP_COUNT).map((group) => group.serverId);
    const virtualServers = counts.byVirtualServer
      .slice(0, OVERVIEW_TOP_COUNT)
      .map((group) => group.virtualServerId);
    return ok({
      counted: counts,
      serverNames: serversNamed
        ? await context.overview.findServerNames(transaction, servers)
        : new Map<string, string>(),
      virtualServerNames: virtualServersNamed
        ? await context.overview.findVirtualServerNames(transaction, virtualServers)
        : new Map<string, string>(),
    });
  });
  if (!read.isOk) return read;
  const { counted, serverNames, virtualServerNames } = read.value;
  const { totals } = counted;
  const document: z.input<typeof usageOverviewsDocumentSchema> = {
    data: {
      type: "usage-overviews",
      id: context.caller.tenantId,
      attributes: {
        from: range.from.toISOString(),
        to: range.to.toISOString(),
        calls: totals.calls,
        people: totals.people,
        denied: totals.denied,
        observed: totals.observed,
        servers: totals.servers,
        virtualServers: totals.virtualServers,
        byServer: counted.byServer.slice(0, OVERVIEW_TOP_COUNT).map(({ serverId, ...count }) => ({
          serverId,
          serverName: serverNames.get(serverId) ?? null,
          ...count,
        })),
        byVirtualServer: counted.byVirtualServer
          .slice(0, OVERVIEW_TOP_COUNT)
          .map(({ virtualServerId, ...count }) => ({
            virtualServerId,
            virtualServerName: virtualServerNames.get(virtualServerId) ?? null,
            ...count,
          })),
        hasMoreServers: counted.byServer.length > OVERVIEW_TOP_COUNT,
        hasMoreVirtualServers: counted.byVirtualServer.length > OVERVIEW_TOP_COUNT,
      },
    },
  };
  return ok({ status: 200, document });
}
