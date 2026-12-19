import type { IKillSwitch } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { testPrincipal as me } from "../constants/testPrincipal.ts";
import { fakeBump } from "./fakeBump.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeEtagOf } from "./fakeEtagOf.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { fakeFilterOf } from "./fakeFilterOf.ts";
import { fakeIdempotent } from "./fakeIdempotent.ts";
import { fakeInDirectory } from "./fakeInDirectory.ts";
import { fakeKillSwitchesInEffect } from "./fakeKillSwitchesInEffect.ts";
import { fakeNextId } from "./fakeNextId.ts";
import { fakeNow as now } from "./fakeNow.ts";
import { fakeResource } from "./fakeResource.ts";

/** The resource object of a kill switch: its server and tool are relationships. */
function killSwitchResource({ serverId, toolId, ...killSwitch }: IKillSwitch): unknown {
  return {
    ...(fakeResource("kill-switches", killSwitch) as object),
    relationships: {
      server: { data: serverId === null ? null : { type: "servers", id: serverId } },
      tool: { data: toolId === null ? null : { type: "tools", id: toolId } },
    },
  };
}

/** A kill switch with its `ETag`. */
function versionedKillSwitch(state: IFakeGatewayState, killSwitch: IKillSwitch, status = 200) {
  return fakeDocument({ data: killSwitchResource(killSwitch) }, status, {
    etag: fakeEtagOf(state, killSwitch.id),
  });
}

/** `GET /v1/kill-switches`, filtered, the last triggered first. */
function listKillSwitches(state: IFakeGatewayState, query: URLSearchParams): Response {
  const statuses = fakeFilterOf(query, "status");
  const scopes = fakeFilterOf(query, "scope");
  const serverIds = fakeFilterOf(query, "server");
  const toolIds = fakeFilterOf(query, "tool");
  const persons = fakeFilterOf(query, "person");
  const items = [...state.killSwitches.values()]
    .filter((killSwitch) => statuses === undefined || statuses.includes(killSwitch.status))
    .filter((killSwitch) => scopes === undefined || scopes.includes(killSwitch.scope))
    .filter((killSwitch) => serverIds === undefined || serverIds.includes(killSwitch.serverId ?? ""))
    .filter((killSwitch) => toolIds === undefined || toolIds.includes(killSwitch.toolId ?? ""))
    .filter((killSwitch) => persons === undefined || persons.includes(killSwitch.person?.id ?? ""))
    .toSorted((left, right) => right.triggeredAt.localeCompare(left.triggeredAt));
  return fakeDocument({ data: items.map(killSwitchResource), links: { next: null, prev: null } });
}

/** Whether a kill switch in effect already stops what a new one of `scope` would. */
function stoppedAlready(
  state: IFakeGatewayState,
  scope: IKillSwitch["scope"],
  { person, serverId, toolId }: Pick<IKillSwitch, "person" | "serverId" | "toolId">,
): boolean {
  return fakeKillSwitchesInEffect(state).some(
    (other) =>
      other.scope === scope &&
      (scope === "person"
        ? other.person?.id === person?.id
        : scope === "tool"
          ? other.toolId === toolId
          : other.serverId === serverId),
  );
}

/** `POST /v1/kill-switches`: stops a server, a tool or a person, unless something stops it already. */
function triggerKillSwitch(state: IFakeGatewayState, body: string): Response {
  const { data } = JSON.parse(body) as {
    data: {
      attributes: { scope: IKillSwitch["scope"]; reason: string; person?: IKillSwitch["person"] };
      relationships?: { server?: { data: { id: string } }; tool?: { data: { id: string } } };
    };
  };
  const { scope, reason } = data.attributes;
  const person = data.attributes.person ?? null;
  const tool = state.tools.get(data.relationships?.tool?.data.id ?? "");
  const serverId = scope === "person" ? null : (tool?.serverId ?? data.relationships?.server?.data.id ?? "");
  if (serverId !== null && !state.servers.has(serverId)) return fakeFailure(404, "not_found");
  if (person !== null && !fakeInDirectory(state, person.id))
    return fakeFailure(422, "subject_not_found", "/data/attributes/person/id");
  const toolId = scope === "tool" ? (tool?.id ?? null) : null;
  if (stoppedAlready(state, scope, { person, serverId, toolId }))
    return fakeFailure(409, "kill_switch_exists");
  const killSwitch: IKillSwitch = {
    id: fakeNextId(state, "ksw"),
    scope,
    person,
    reason: reason.trim(),
    status: "active",
    triggeredAt: now(),
    triggeredBy: me,
    releaseReason: null,
    releasedAt: null,
    releasedBy: null,
    serverId,
    toolId,
  };
  state.killSwitches.set(killSwitch.id, killSwitch);
  return versionedKillSwitch(state, killSwitch, 201);
}

/** `POST /v1/kill-switches/{id}/release` with the reason. */
async function releaseKillSwitch(state: IFakeGatewayState, request: Request, killSwitch: IKillSwitch) {
  if (killSwitch.status === "released") return fakeFailure(409, "kill_switch_released");
  const reason = ((await request.json()) as { meta: { reason: string } }).meta.reason;
  const released: IKillSwitch = {
    ...killSwitch,
    status: "released",
    releaseReason: reason,
    releasedAt: now(),
    releasedBy: me,
  };
  state.killSwitches.set(killSwitch.id, released);
  fakeBump(state, killSwitch.id);
  return versionedKillSwitch(state, released);
}

/**
 * The answers below `/v1/kill-switches`.
 * @param state The fake gateway's state.
 * @param request The request.
 * @param path The path below the collection.
 * @param query The request's query.
 * @returns The answer.
 */
export async function answerFakeKillSwitches(
  state: IFakeGatewayState,
  request: Request,
  path: string,
  query: URLSearchParams,
): Promise<Response> {
  if (path === "" && request.method === "GET") return listKillSwitches(state, query);
  if (path === "" && request.method === "POST")
    return fakeIdempotent(state, request, (body) => triggerKillSwitch(state, body));
  const [, id = "", action] = /^\/([^/]+)(?:\/(release))?$/u.exec(path) ?? [];
  const killSwitch = state.killSwitches.get(id);
  if (killSwitch === undefined) return fakeFailure(404, "not_found");
  if (action === undefined && request.method === "GET") return versionedKillSwitch(state, killSwitch);
  if (action === "release" && request.method === "POST") return releaseKillSwitch(state, request, killSwitch);
  return fakeFailure(405, "method_not_allowed");
}
