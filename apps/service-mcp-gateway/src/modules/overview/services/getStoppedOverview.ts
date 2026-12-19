import { err, type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import type { OperationResult } from "@fundusstack/server";
import type { z } from "zod";
import { withTenantSnapshot } from "../../../repositories/withTenantSnapshot.ts";
import type { RequestContext } from "../../../interfaces/RequestContext.ts";
import { canReadKillSwitches } from "../../killSwitches/services/canReadKillSwitches.ts";
import { countKillSwitchesInEffect } from "../../killSwitches/repositories/countKillSwitchesInEffect.ts";
import { findKillSwitchesInEffect } from "../../killSwitches/repositories/findKillSwitchesInEffect.ts";
import { killSwitchStatusOf } from "../../killSwitches/services/killSwitchStatusOf.ts";
import { canReadServers } from "../../servers/services/canReadServers.ts";
import { findBlockedServers } from "../../servers/repositories/findBlockedServers.ts";
import { findServerNames } from "../../servers/repositories/findServerNames.ts";
import { findToolNames } from "../../servers/repositories/findToolNames.ts";
import { overviewTopCount } from "../constants/overviewTopCount.ts";
import type { stoppedOverviewsDocumentSchema } from "../schemas/stoppedOverviewsDocumentSchema.ts";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";

/** The attributes of the document. */
type StoppedOverview = z.input<typeof stoppedOverviewsDocumentSchema>["data"]["attributes"];

/**
 * `getStoppedOverview`: "Is anything stopped?". The kill
 * switches in effect, counted per scope with the ten newest of servers and
 * tools, for a caller with `mcp-gateway.use_kill_switch`, and the blocked
 * servers with the ten most recently changed, for a caller who may read
 * servers (.docs/api.md rule 4). It needs `mcp-gateway.use`, the
 * operation's permission (`403`); then a part the caller may not read is `null`;
 * a caller who may read neither is refused with `403`.
 * Kill switches of a person are only counted, and no reason is shown,
 * since either may name a person. One snapshot, so counts and lists agree.
 */
export async function getStoppedOverview(
  context: RequestContext,
): Promise<IResult<OperationResult, RequestError>> {
  const permitted = await requireTenantPermission(context, permissions.use);
  if (!permitted.isOk) return permitted;
  const [killSwitchesReadable, serversReadable] = await Promise.all([
    canReadKillSwitches(context),
    canReadServers(context),
  ]);
  if (!killSwitchesReadable.isOk) return killSwitchesReadable;
  if (!serversReadable.isOk) return serversReadable;
  const readsKillSwitches = killSwitchesReadable.value;
  const readsServers = serversReadable.value;
  if (!readsKillSwitches && !readsServers) {
    return err(
      permissionMissingError([
        permissions.manageServers,
        permissions.approveServers,
        permissions.useKillSwitch,
      ]),
    );
  }
  const read = await withTenantSnapshot(
    context,
    async (transaction): Promise<IResult<StoppedOverview, never>> => {
      let killSwitches: StoppedOverview["killSwitches"] = null;
      if (readsKillSwitches) {
        const counts = await countKillSwitchesInEffect(transaction);
        const rows = await findKillSwitchesInEffect(transaction, { limit: overviewTopCount });
        const serverIds = rows.flatMap((row) => (row.serverId === null ? [] : [row.serverId]));
        const toolIds = rows.flatMap((row) => (row.toolId === null ? [] : [row.toolId]));
        const serverNames = await findServerNames(transaction, [...new Set(serverIds)]);
        const toolNames = await findToolNames(transaction, toolIds);
        killSwitches = {
          servers: counts.server,
          tools: counts.tool,
          persons: counts.person,
          latest: rows.flatMap((row) => {
            const status = killSwitchStatusOf(row);
            if (row.serverId === null || status === "released" || row.scope === "person") return [];
            return [
              {
                killSwitchId: row.id,
                scope: row.scope === "tool" ? "tool" : "server",
                status,
                serverId: row.serverId,
                serverName: serverNames.get(row.serverId) ?? null,
                toolId: row.toolId,
                toolName: row.toolId === null ? null : (toolNames.get(row.toolId) ?? null),
                triggeredAt: row.triggeredAt.toISOString(),
              },
            ];
          }),
        };
      }
      let blockedServers: StoppedOverview["blockedServers"] = null;
      if (readsServers) {
        const blocked = await findBlockedServers(transaction, { limit: overviewTopCount });
        blockedServers = {
          count: blocked.count,
          latest: blocked.servers.map((server) => ({ serverId: server.id, serverName: server.name })),
        };
      }
      return ok({ killSwitches, blockedServers });
    },
  );
  if (!read.isOk) return read;
  const attributes = read.value;
  const document: z.input<typeof stoppedOverviewsDocumentSchema> = {
    data: { type: "stopped-overviews", id: context.caller.tenantId, attributes },
  };
  return ok({ status: 200, document });
}
