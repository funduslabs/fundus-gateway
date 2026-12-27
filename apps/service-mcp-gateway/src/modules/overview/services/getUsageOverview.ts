import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IOperationResult } from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IAuditTimeRange } from "../../../interfaces/IAuditTimeRange.ts";
import type { IUsageCounts } from "../../../interfaces/IUsageCounts.ts";
import { auditTimeRangeOf } from "../../../services/auditTimeRangeOf.ts";
import { defaultOverviewRangeMs } from "../constants/defaultOverviewRangeMs.ts";
import { MAX_USAGE_RANGE_DAYS } from "../constants/MAX_USAGE_RANGE_DAYS.ts";
import { OVERVIEW_TOP_COUNT } from "../constants/OVERVIEW_TOP_COUNT.ts";
import type { overviewRangeQuerySchema } from "../schemas/overviewRangeQuerySchema.ts";
import type { usageOverviewsDocumentSchema } from "../schemas/usageOverviewsDocumentSchema.ts";

/**
 * Counts the calls of the range and reads the names of the top servers and
 * virtual servers for a caller who may read them.
 *
 * @param context - The request, with the overview's dependencies.
 * @param range - The time range.
 * @param named - Whether server names and virtual server names are shown.
 * @returns The counts and the names, or the error of the transaction.
 */
async function readUsage(
  context: IRequestContext,
  range: IAuditTimeRange,
  named: { readonly isServerNamed: boolean; readonly isVirtualServerNamed: boolean },
) {
  return withTenantTransaction(context, async (transaction) => {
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
      serverNames: named.isServerNamed
        ? await context.overview.findServerNames(transaction, servers)
        : new Map<string, string>(),
      virtualServerNames: named.isVirtualServerNamed
        ? await context.overview.findVirtualServerNames(transaction, virtualServers)
        : new Map<string, string>(),
    });
  });
}

/**
 * The attributes of the `usage-overviews` document: the totals and the top servers and virtual servers.
 *
 * @param range - The time range.
 * @param counted - The usage counts.
 * @param names - The names of servers and virtual servers, empty for a caller who may not read them.
 * @returns The document's attributes.
 */
function attributesOf(
  range: IAuditTimeRange,
  counted: IUsageCounts,
  names: {
    readonly serverNames: ReadonlyMap<string, string>;
    readonly virtualServerNames: ReadonlyMap<string, string>;
  },
): z.input<typeof usageOverviewsDocumentSchema>["data"]["attributes"] {
  const { totals } = counted;
  const { serverNames, virtualServerNames } = names;
  return {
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
  };
}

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
): Promise<IResult<IOperationResult, IRequestError>> {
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
  const read = await readUsage(context, range, {
    isServerNamed: serversReadable.value,
    isVirtualServerNamed: virtualServersManaged.value,
  });
  if (!read.isOk) return read;
  const { counted, ...names } = read.value;
  const document: z.input<typeof usageOverviewsDocumentSchema> = {
    data: {
      type: "usage-overviews",
      id: context.caller.tenantId,
      attributes: attributesOf(range, counted, names),
    },
  };
  return ok({ status: 200, document });
}
