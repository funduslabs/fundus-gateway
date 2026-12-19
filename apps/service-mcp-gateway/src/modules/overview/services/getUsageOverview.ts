import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { OperationResult } from "@fundusstack/server";
import type { z } from "zod";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { RequestContext } from "../../../interfaces/RequestContext.ts";
import { auditTimeRangeOf } from "../../audit/services/auditTimeRangeOf.ts";
import { countUsage } from "../../audit/repositories/countUsage.ts";
import { canReadServers } from "../../servers/services/canReadServers.ts";
import { findServerNames } from "../../servers/repositories/findServerNames.ts";
import { canManageVirtualServers } from "../../virtualServers/services/canManageVirtualServers.ts";
import { findVirtualServerNames } from "../../virtualServers/repositories/findVirtualServerNames.ts";
import { defaultOverviewRangeMs } from "../constants/defaultOverviewRangeMs.ts";
import { maxUsageRangeDays } from "../constants/maxUsageRangeDays.ts";
import { overviewTopCount } from "../constants/overviewTopCount.ts";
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
 */
export async function getUsageOverview(
  context: RequestContext,
  query: z.output<typeof overviewRangeQuerySchema>,
): Promise<IResult<OperationResult, RequestError>> {
  const ranged = auditTimeRangeOf(query, { defaultMs: defaultOverviewRangeMs, maxDays: maxUsageRangeDays });
  if (!ranged.isOk) return ranged;
  const range = ranged.value;
  const permitted = await requireTenantPermission(context, permissions.readAudit);
  if (!permitted.isOk) return permitted;
  const [serversReadable, virtualServersManaged] = await Promise.all([
    canReadServers(context),
    canManageVirtualServers(context),
  ]);
  if (!serversReadable.isOk) return serversReadable;
  if (!virtualServersManaged.isOk) return virtualServersManaged;
  const serversNamed = serversReadable.value;
  const virtualServersNamed = virtualServersManaged.value;
  const read = await withTenantTransaction(context, async (transaction) => {
    const counts = await countUsage(transaction, { ...range, limit: overviewTopCount + 1 });
    const servers = counts.byServer.slice(0, overviewTopCount).map((group) => group.serverId);
    const virtualServers = counts.byVirtualServer
      .slice(0, overviewTopCount)
      .map((group) => group.virtualServerId);
    return ok({
      counted: counts,
      serverNames: serversNamed ? await findServerNames(transaction, servers) : new Map<string, string>(),
      virtualServerNames: virtualServersNamed
        ? await findVirtualServerNames(transaction, virtualServers)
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
        byServer: counted.byServer.slice(0, overviewTopCount).map(({ serverId, ...count }) => ({
          serverId,
          serverName: serverNames.get(serverId) ?? null,
          ...count,
        })),
        byVirtualServer: counted.byVirtualServer
          .slice(0, overviewTopCount)
          .map(({ virtualServerId, ...count }) => ({
            virtualServerId,
            virtualServerName: virtualServerNames.get(virtualServerId) ?? null,
            ...count,
          })),
        truncated: {
          servers: counted.byServer.length > overviewTopCount,
          virtualServers: counted.byVirtualServer.length > overviewTopCount,
        },
      },
    },
  };
  return ok({ status: 200, document });
}
