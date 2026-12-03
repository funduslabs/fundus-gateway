import { permissions } from "@funduslabs/mcp-gateway-contracts";
import type { OperationResult } from "@funduslabs/server";
import type { z } from "zod";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { auditTimeRangeOf, countUsage } from "../../audit/index.ts";
import { canReadServers, findServerNames } from "../../servers/index.ts";
import { canManageVirtualServers, findVirtualServerNames } from "../../virtual_servers/index.ts";
import { defaultOverviewRangeMs, maxOverviewRangeDays, overviewTopCount } from "../overviewConstants.ts";
import type { overviewRangeQuerySchema } from "../schemas/overviewRangeQuerySchema.ts";
import type { usageOverviewsDocumentSchema } from "../schemas/usageOverviewsDocumentSchema.ts";

/**
 * `getUsageOverview`: "Which clients access which systems?" (ADR 0031
 * §3). The calls of a time range from the audit records: the totals, and
 * per server and per virtual server (what an MCP client connects to), most
 * calls first, the top ten of each, with how many were denied and how many
 * observe mode let through. Never per client (ADR 0003 §2.7). Needs
 * `mcp_gateway.read_audit` (`403` without). Server names are shown to
 * callers who may read servers, virtual server names to those who may
 * read virtual servers (docs/api.md rule 4), `null` otherwise.
 */
export async function getUsageOverview(
  context: RequestContext,
  query: z.output<typeof overviewRangeQuerySchema>,
): Promise<OperationResult> {
  const range = auditTimeRangeOf(query, { defaultMs: defaultOverviewRangeMs, maxDays: maxOverviewRangeDays });
  await requireTenantPermission(context, permissions.readAudit);
  const [serversNamed, virtualServersNamed] = await Promise.all([
    canReadServers(context),
    canManageVirtualServers(context),
  ]);
  const { counted, serverNames, virtualServerNames } = await withTenantTransaction(
    context,
    async (transaction) => {
      const counts = await countUsage(transaction, { ...range, limit: overviewTopCount + 1 });
      const servers = counts.byServer.slice(0, overviewTopCount).map((group) => group.serverId);
      const virtualServers = counts.byVirtualServer
        .slice(0, overviewTopCount)
        .map((group) => group.virtualServerId);
      return {
        counted: counts,
        serverNames: serversNamed ? await findServerNames(transaction, servers) : new Map<string, string>(),
        virtualServerNames: virtualServersNamed
          ? await findVirtualServerNames(transaction, virtualServers)
          : new Map<string, string>(),
      };
    },
  );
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
  return { status: 200, document };
}
