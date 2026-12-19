import type { IAuditRecord, IUsageOverview } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeCountOf } from "./fakeCountOf.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeGroupsOf as groupsOf } from "./fakeGroupsOf.ts";
import { fakeOverviewResource } from "./fakeOverviewResource.ts";
import { fakeServerName } from "./fakeServerName.ts";

/** The usage counts of some records: calls, callers, denied and only observed. */
function usageOf(records: readonly IAuditRecord[]) {
  return {
    ...fakeCountOf(records),
    denied: records.filter((record) => record.decision === "denied").length,
    observed: records.filter((record) => record.decision === "observed").length,
  };
}

/**
 * `GET /v1/overview/usage`: the calls of the range, by server and virtual server.
 * @param state The fake gateway's state.
 * @param inRange The records of the range.
 * @param range The range.
 * @returns The answer.
 */
export function fakeUsageOverview(
  state: IFakeGatewayState,
  inRange: readonly IAuditRecord[],
  range: { readonly from: string; readonly to: string },
): Response {
  const byServer = groupsOf(inRange, (record) => record.serverId);
  const byVirtualServer = groupsOf(inRange, (record) => record.virtualServerId);
  return fakeDocument({
    data: fakeOverviewResource<IUsageOverview>("usage-overviews", {
      ...range,
      ...usageOf(inRange),
      servers: new Set(inRange.map((record) => record.serverId).filter((id) => id !== null)).size,
      virtualServers: new Set(inRange.map((record) => record.virtualServerId).filter((id) => id !== null))
        .size,
      byServer: byServer.kept.map(([serverId, records]) => ({
        serverId,
        serverName: fakeServerName(state, serverId),
        ...usageOf(records),
      })),
      byVirtualServer: byVirtualServer.kept.map(([virtualServerId, records]) => ({
        virtualServerId,
        virtualServerName: state.virtualServers.get(virtualServerId)?.name ?? null,
        ...usageOf(records),
      })),
      hasMoreServers: byServer.truncated,
      hasMoreVirtualServers: byVirtualServer.truncated,
    }),
  });
}
