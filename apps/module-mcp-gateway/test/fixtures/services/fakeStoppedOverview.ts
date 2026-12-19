import type { IStoppedOverview } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeOverviewResource } from "./fakeOverviewResource.ts";
import { fakeServerName } from "./fakeServerName.ts";

/**
 * `GET /v1/overview/stopped`: the kill switches in effect and the blocked servers, the latest first.
 * @param state The fake gateway's state.
 * @returns The answer.
 */
export function fakeStoppedOverview(state: IFakeGatewayState): Response {
  const stopping = [...state.killSwitches.values()]
    .filter((killSwitch) => killSwitch.status === "active" || killSwitch.status === "releasing")
    .toSorted((left, right) => right.triggeredAt.localeCompare(left.triggeredAt));
  const blocked = [...state.servers.values()]
    .filter((server) => server.status === "blocked")
    .toSorted((left, right) => right.updatedAt.localeCompare(left.updatedAt));
  return fakeDocument({
    data: fakeOverviewResource<IStoppedOverview>("stopped-overviews", {
      killSwitches: {
        servers: stopping.filter((killSwitch) => killSwitch.scope === "server").length,
        tools: stopping.filter((killSwitch) => killSwitch.scope === "tool").length,
        persons: stopping.filter((killSwitch) => killSwitch.scope === "person").length,
        latest: stopping
          .filter((killSwitch) => killSwitch.scope !== "person")
          .slice(0, 10)
          .map((killSwitch) => ({
            killSwitchId: killSwitch.id,
            scope: killSwitch.scope as "server" | "tool",
            status: killSwitch.status as "active" | "releasing",
            serverId: killSwitch.serverId!,
            serverName: fakeServerName(state, killSwitch.serverId!),
            toolId: killSwitch.toolId,
            toolName: killSwitch.toolId === null ? null : (state.tools.get(killSwitch.toolId)?.name ?? null),
            triggeredAt: killSwitch.triggeredAt,
          })),
      },
      blockedServers: {
        count: blocked.length,
        latest: blocked.slice(0, 10).map((server) => ({ serverId: server.id, serverName: server.name })),
      },
    }),
  });
}
