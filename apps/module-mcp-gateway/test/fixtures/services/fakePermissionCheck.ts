import type { IServer } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { fakeInDirectory } from "./fakeInDirectory.ts";
import { fakeKillSwitchesInEffect } from "./fakeKillSwitchesInEffect.ts";

/** Whether the subject holds a grant of the tool, directly or through a team. */
function grantedTo(state: IFakeGatewayState, toolId: string, server: IServer, subjectId: string): boolean {
  const teams = Object.entries(state.fixtures.teamMembers)
    .filter(([, members]) => members.includes(subjectId))
    .map(([team]) => team);
  return [...state.grants.values()].some(
    (grant) =>
      grant.status === "active" &&
      (grant.toolId === toolId ||
        (grant.toolId === null && grant.serverId === server.id && grant.access === "tools")) &&
      (grant.subject.id === subjectId || (grant.subject.type === "team" && teams.includes(grant.subject.id))),
  );
}

/**
 * `GET /v1/tools/{id}/permission-check`, computed like `tool#admit` and `tool#call`.
 * @param state The fake gateway's state.
 * @param toolId The tool.
 * @param query The request's query with the subject.
 * @returns The answer.
 */
export function fakePermissionCheck(
  state: IFakeGatewayState,
  toolId: string,
  query: URLSearchParams,
): Response {
  const tool = state.tools.get(toolId);
  const server = state.servers.get(tool?.serverId ?? "");
  const subjectId = query.get("subjectId") ?? "";
  const subjectType = query.get("subjectType") ?? "";
  if (tool === undefined || server === undefined) return fakeFailure(404, "not_found");
  if (!fakeInDirectory(state, subjectId)) return fakeFailure(422, "subject_not_found");
  const stops = fakeKillSwitchesInEffect(state);
  const admitted = !stops.some((killSwitch) => killSwitch.person?.id === subjectId);
  const available =
    admitted &&
    tool.status === "approved" &&
    server.status === "approved" &&
    !stops.some((killSwitch) => killSwitch.toolId === toolId) &&
    !stops.some((killSwitch) => killSwitch.scope === "server" && killSwitch.serverId === server.id);
  const granted = grantedTo(state, toolId, server, subjectId);
  const call = granted && available;
  return fakeDocument({
    data: {
      type: "tool-permission-checks",
      id: `${toolId}:${subjectId}`,
      attributes: {
        subject: { type: subjectType, id: subjectId },
        isAllowed: call || (available && server.isObserved),
        canCall: call,
        isGranted: granted,
        isAvailable: available,
        isAdmitted: admitted,
      },
      relationships: { tool: { data: { type: "tools", id: toolId } } },
    },
  });
}
