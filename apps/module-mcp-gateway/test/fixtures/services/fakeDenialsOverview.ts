import type { IAuditRecord, IDenialsOverview } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeCountOf as countOf } from "./fakeCountOf.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeGroupsOf as groupsOf } from "./fakeGroupsOf.ts";
import { fakeOverviewResource } from "./fakeOverviewResource.ts";
import { fakeServerName } from "./fakeServerName.ts";

/**
 * `GET /v1/overview/denials`: the denied calls of the range, by reason, server and tool.
 * @param state The fake gateway's state.
 * @param inRange The records of the range.
 * @param range The range.
 * @returns The answer.
 */
export function fakeDenialsOverview(
  state: IFakeGatewayState,
  inRange: readonly IAuditRecord[],
  range: { readonly from: string; readonly to: string },
): Response {
  const denied = inRange.filter((record) => record.decision === "denied");
  const byServer = groupsOf(denied, (record) => record.serverId);
  const byTool = groupsOf(denied, (record) => record.toolId);
  const byReason = groupsOf(denied, (record) => record.reason);
  return fakeDocument({
    data: fakeOverviewResource<IDenialsOverview>("denials-overviews", {
      ...range,
      ...countOf(denied),
      tools: new Set(denied.map((record) => record.toolId).filter((id) => id !== null)).size,
      servers: new Set(denied.map((record) => record.serverId).filter((id) => id !== null)).size,
      byReason: byReason.kept.map(([reason, records]) => ({ reason, ...countOf(records) })),
      byServer: byServer.kept.map(([serverId, records]) => ({
        serverId,
        serverName: fakeServerName(state, serverId),
        ...countOf(records),
      })),
      byTool: byTool.kept.map(([toolId, records]) => ({
        toolId,
        toolName: state.tools.get(toolId)?.name ?? null,
        serverId: records[0]!.serverId!,
        serverName: fakeServerName(state, records[0]!.serverId!),
        ...countOf(records),
      })),
      hasMoreServers: byServer.truncated,
      hasMoreTools: byTool.truncated,
    }),
  });
}
