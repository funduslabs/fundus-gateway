import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import type { IOperationResult } from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { withTenantSnapshot } from "../../../repositories/withTenantSnapshot.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IKillSwitchRow } from "../../../interfaces/IKillSwitchRow.ts";
import { killSwitchStatusOf } from "../../../services/killSwitchStatusOf.ts";
import { OVERVIEW_TOP_COUNT } from "../constants/OVERVIEW_TOP_COUNT.ts";
import type { IStoppedOverview } from "../interfaces/IStoppedOverview.ts";
import type { stoppedOverviewsDocumentSchema } from "../schemas/stoppedOverviewsDocumentSchema.ts";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";

/**
 * The newest kill switches of servers and tools still in effect, with the
 * names of their servers and tools; a person's is only counted.
 *
 * @param rows - The newest kill switches in effect.
 * @param names - The names of their servers and tools.
 * @returns The kill switches as the overview shows them.
 */
function latestKillSwitchesOf(
  rows: readonly IKillSwitchRow[],
  names: {
    readonly serverNames: ReadonlyMap<string, string>;
    readonly toolNames: ReadonlyMap<string, string>;
  },
): NonNullable<IStoppedOverview["killSwitches"]>["latest"] {
  return rows.flatMap((row) => {
    const status = killSwitchStatusOf(row);
    if (row.serverId === null || status === "released" || row.scope === "person") return [];
    return [
      {
        killSwitchId: row.id,
        scope: row.scope === "tool" ? "tool" : "server",
        status,
        serverId: row.serverId,
        serverName: names.serverNames.get(row.serverId) ?? null,
        toolId: row.toolId,
        toolName: row.toolId === null ? null : (names.toolNames.get(row.toolId) ?? null),
        triggeredAt: row.triggeredAt.toISOString(),
      },
    ];
  });
}

/**
 * The kill switches in effect, counted per scope, with the ten newest of servers and tools.
 *
 * @param context - The request, with the overview's dependencies.
 * @param transaction - The tenant snapshot.
 * @returns The kill switches part of the overview.
 */
async function killSwitchesOf(
  context: IRequestContext,
  transaction: ITenantTransaction,
): Promise<NonNullable<IStoppedOverview["killSwitches"]>> {
  const counts = await context.overview.countKillSwitchesInEffect(transaction);
  const rows = await context.overview.findKillSwitchesInEffect(transaction, {
    limit: OVERVIEW_TOP_COUNT,
  });
  const serverIds = rows.flatMap((row) => (row.serverId === null ? [] : [row.serverId]));
  const toolIds = rows.flatMap((row) => (row.toolId === null ? [] : [row.toolId]));
  const serverNames = await context.overview.findServerNames(transaction, [...new Set(serverIds)]);
  const toolNames = await context.overview.findToolNames(transaction, toolIds);
  return {
    servers: counts.server,
    tools: counts.tool,
    persons: counts.person,
    latest: latestKillSwitchesOf(rows, { serverNames, toolNames }),
  };
}

/**
 * The blocked servers, counted, with the ten most recently changed.
 *
 * @param context - The request, with the overview's dependencies.
 * @param transaction - The tenant snapshot.
 * @returns The blocked servers part of the overview.
 */
async function blockedServersOf(
  context: IRequestContext,
  transaction: ITenantTransaction,
): Promise<NonNullable<IStoppedOverview["blockedServers"]>> {
  const blocked = await context.overview.findBlockedServers(transaction, { limit: OVERVIEW_TOP_COUNT });
  return {
    count: blocked.count,
    latest: blocked.servers.map((server) => ({ serverId: server.id, serverName: server.name })),
  };
}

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
 *
 * @param context - The request, with the caller whose permissions are checked and the overview's dependencies.
 * @returns The `200` result with the tenant's `stopped-overviews` document, or the `403` or read error.
 */
export async function getStoppedOverview(
  context: IRequestContext,
): Promise<IResult<IOperationResult, IRequestError>> {
  const permitted = await requireTenantPermission(context, PERMISSIONS.use);
  if (!permitted.isOk) return permitted;
  const [killSwitchesReadable, serversReadable] = await Promise.all([
    context.overview.canReadKillSwitches(context),
    context.overview.canReadServers(context),
  ]);
  if (!killSwitchesReadable.isOk) return killSwitchesReadable;
  if (!serversReadable.isOk) return serversReadable;
  const readsKillSwitches = killSwitchesReadable.value;
  const readsServers = serversReadable.value;
  if (!readsKillSwitches && !readsServers) {
    return err(
      permissionMissingError([
        PERMISSIONS.manageServers,
        PERMISSIONS.approveServers,
        PERMISSIONS.useKillSwitch,
      ]),
    );
  }
  const read = await withTenantSnapshot(
    context,
    async (transaction): Promise<IResult<IStoppedOverview, never>> => {
      const killSwitches = readsKillSwitches ? await killSwitchesOf(context, transaction) : null;
      const blockedServers = readsServers ? await blockedServersOf(context, transaction) : null;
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
