import type { IPermission } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeAddGrant } from "./fakeAddGrant.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeEtagOf } from "./fakeEtagOf.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { fakeFilterOf } from "./fakeFilterOf.ts";
import { fakeIdempotent } from "./fakeIdempotent.ts";
import { fakeInDirectory } from "./fakeInDirectory.ts";
import { fakeResource } from "./fakeResource.ts";

/** The resource object of a grant: its server and tool are relationships. */
function permissionResource({ serverId, toolId, ...grant }: IPermission): unknown {
  return {
    ...(fakeResource("permissions", grant) as object),
    relationships: {
      server: { data: { type: "servers", id: serverId } },
      tool: { data: toolId === null ? null : { type: "tools", id: toolId } },
    },
  };
}

/** `GET /v1/permissions`, filtered by server, tool and subject, newest first. */
function listPermissions(state: IFakeGatewayState, query: URLSearchParams): Response {
  const serverIds = fakeFilterOf(query, "server");
  const toolIds = fakeFilterOf(query, "tool");
  const subjects = fakeFilterOf(query, "subject");
  const items = [...state.grants.values()]
    .filter((grant) => serverIds === undefined || serverIds.includes(grant.serverId))
    .filter((grant) => toolIds === undefined || toolIds.includes(grant.toolId ?? ""))
    .filter((grant) => subjects === undefined || subjects.includes(grant.subject.id))
    .toSorted((left, right) => right.createdAt.localeCompare(left.createdAt));
  return fakeDocument({ data: items.map(permissionResource), links: { next: null, prev: null } });
}

/** `POST /v1/permissions`: a grant on an approved server or tool, for a subject of the directory. */
function createPermission(state: IFakeGatewayState, body: string): Response {
  const { data } = JSON.parse(body) as {
    data: {
      attributes: { access: IPermission["access"]; subject: IPermission["subject"] };
      relationships: { server?: { data: { id: string } }; tool?: { data: { id: string } } };
    };
  };
  const tool = state.tools.get(data.relationships.tool?.data.id ?? "");
  const serverId = tool?.serverId ?? data.relationships.server?.data.id ?? "";
  if (
    state.servers.get(serverId)?.status !== "approved" ||
    (tool !== undefined && tool.status !== "approved")
  )
    return fakeFailure(404, "not_found");
  if (!fakeInDirectory(state, data.attributes.subject.id))
    return fakeFailure(422, "subject_not_found", "/data/attributes/subject/id");
  const added = fakeAddGrant(state, {
    access: data.attributes.access,
    subject: data.attributes.subject,
    serverId,
    toolId: tool?.id ?? null,
  });
  if (added === undefined) return fakeFailure(409, "permission_exists");
  return fakeDocument({ data: permissionResource(added) }, 201, { etag: fakeEtagOf(state, added.id) });
}

/**
 * The answers below `/v1/permissions`.
 * @param state The fake gateway's state.
 * @param request The request.
 * @param path The path below the collection.
 * @param query The request's query.
 * @returns The answer.
 */
export async function answerFakePermissions(
  state: IFakeGatewayState,
  request: Request,
  path: string,
  query: URLSearchParams,
): Promise<Response> {
  if (path === "" && request.method === "GET") return listPermissions(state, query);
  if (path === "" && request.method === "POST")
    return fakeIdempotent(state, request, (body) => createPermission(state, body));
  const grant = state.grants.get(path.slice(1));
  if (grant === undefined) return fakeFailure(404, "not_found");
  if (request.method === "GET")
    return fakeDocument({ data: permissionResource(grant) }, 200, { etag: fakeEtagOf(state, grant.id) });
  if (request.method === "DELETE") {
    if (request.headers.get("if-match") !== fakeEtagOf(state, grant.id))
      return fakeFailure(412, "precondition_failed");
    state.grants.delete(grant.id);
    return new Response(null, { status: 204 });
  }
  return fakeFailure(405, "method_not_allowed");
}
