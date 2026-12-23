import type { IPermission, IServer } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { answerFakeServerCredentials } from "./answerFakeServerCredentials.ts";
import { fakeAddGrant } from "./fakeAddGrant.ts";
import { fakeAttributesOf } from "./fakeAttributesOf.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeEtagOf } from "./fakeEtagOf.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { fakeIdempotent } from "./fakeIdempotent.ts";
import { fakeInDirectory } from "./fakeInDirectory.ts";
import { fakeList } from "./fakeList.ts";
import { fakeRegisterServer } from "./fakeRegisterServer.ts";
import { fakeResource } from "./fakeResource.ts";
import { fakeSetServer } from "./fakeSetServer.ts";
import { fakeVersioned } from "./fakeVersioned.ts";

/** `GET /v1/servers`, filtered by status, owner and search, by name. */
function listServers(state: IFakeGatewayState, query: URLSearchParams): Response {
  const statuses = query.get("filter[status]")?.split(",");
  const owners = query.get("filter[owner]")?.split(",");
  const search = query.get("filter[search]")?.toLowerCase();
  return fakeList(
    "servers",
    [...state.servers.values()]
      .filter((server) => statuses === undefined || statuses.includes(server.status))
      .filter((server) => owners === undefined || owners.includes(server.owner.id))
      .filter(
        (server) =>
          search === undefined ||
          [server.name, server.description, server.prefix].some((text) =>
            text.toLowerCase().includes(search),
          ),
      )
      .toSorted((left, right) => left.name.localeCompare(right.name)),
  );
}

/** `GET /v1/servers/{id}/recommended-permissions` with their `ETag`. */
function listRecommendations(state: IFakeGatewayState, id: string): Response {
  return fakeDocument(
    {
      data: (state.fixtures.recommendations[id] ?? []).map((recommendation) =>
        fakeResource("recommended-permissions", recommendation),
      ),
      links: { next: null, prev: null },
    },
    200,
    { etag: fakeEtagOf(state, `recommendations:${id}`) },
  );
}

/** `POST /v1/servers/{id}/apply-recommended-permissions`: grants the recommended tools to the grantees. */
async function applyRecommendations(state: IFakeGatewayState, request: Request, server: IServer) {
  const id = server.id;
  if (request.headers.get("if-match") !== fakeEtagOf(state, `recommendations:${id}`))
    return fakeFailure(412, "precondition_failed");
  const applied = (await request.json()) as {
    data: { attributes: { grants: { recommendation: string; grantees: IPermission["subject"][] }[] } };
  };
  for (const { recommendation, grantees } of applied.data.attributes.grants) {
    const recommended = (state.fixtures.recommendations[id] ?? []).find(
      (candidate) => candidate.recommendation === recommendation,
    );
    for (const grantee of grantees) {
      if (!fakeInDirectory(state, grantee.id))
        return fakeFailure(422, "grantee_unknown", "/data/attributes/grants");
      for (const tool of recommended?.tools ?? [])
        fakeAddGrant(state, { access: "tools", subject: grantee, serverId: id, toolId: tool.id });
    }
  }
  return fakeVersioned(state, "servers", server);
}

/** `PATCH /v1/servers/{id}`: observe mode, or a status the server may change to. */
async function changeServer(state: IFakeGatewayState, request: Request, server: IServer) {
  const id = server.id;
  const attributes = await fakeAttributesOf(request);
  if (typeof attributes["isObserved"] === "boolean") {
    fakeSetServer(state, { ...server, isObserved: attributes["isObserved"] });
    return fakeVersioned(state, "servers", state.servers.get(id)!);
  }
  const status = attributes["status"] as "approved" | "blocked" | undefined;
  if (status === undefined) return fakeFailure(400, "invalid_request", "/data/attributes");
  if (server.status !== status && server.status !== (status === "blocked" ? "approved" : "blocked"))
    return fakeFailure(409, "server_status_transition_forbidden", "/data/attributes/status");
  fakeSetServer(state, {
    ...server,
    status,
    statusReason: (attributes["reason"] as string | undefined) ?? null,
  });
  return fakeVersioned(state, "servers", state.servers.get(id)!);
}

/** `GET /v1/servers/{id}/tools`, by name, in pages of `page[size]` as the service answers them. */
function listTools(state: IFakeGatewayState, request: Request, server: IServer): Response {
  const url = new URL(request.url);
  const start = Number(url.searchParams.get("page[after]") ?? 0);
  const end = start + Number(url.searchParams.get("page[size]") ?? 50);
  const tools = [...state.tools.values()]
    .filter((tool) => tool.serverId === server.id)
    .map(({ serverId: _serverId, ...tool }) => tool)
    .toSorted((left, right) => left.name.localeCompare(right.name));
  return fakeDocument({
    data: tools.slice(start, end).map((tool) => fakeResource("tools", tool)),
    links: { next: end < tools.length ? `${url.pathname}?page[after]=${end}` : null, prev: null },
  });
}

/** The answers below `/v1/servers/{id}/…`. */
function answerChild(state: IFakeGatewayState, request: Request, server: IServer, child: string) {
  const method = request.method;
  if (child === "tools" && method === "GET") return listTools(state, request, server);
  if (child === "recommended-permissions" && method === "GET") return listRecommendations(state, server.id);
  if (child === "apply-recommended-permissions" && method === "POST")
    return applyRecommendations(state, request, server);
  if (child === "credentials") return answerFakeServerCredentials(state, request, server);
  return fakeFailure(404, "not_found");
}

/**
 * The answers below `/v1/servers`.
 * @param state The fake gateway's state.
 * @param request The request.
 * @param path The path below the collection.
 * @param query The request's query.
 * @returns The answer.
 */
export async function answerFakeServers(
  state: IFakeGatewayState,
  request: Request,
  path: string,
  query: URLSearchParams,
): Promise<Response> {
  const method = request.method;
  if (path === "") {
    if (method === "POST") return fakeIdempotent(state, request, (body) => fakeRegisterServer(state, body));
    return listServers(state, query);
  }
  const [, id = "", child] = /^\/([^/]+)(?:\/(.+))?$/u.exec(path) ?? [];
  const server = state.servers.get(id);
  if (server === undefined) return fakeFailure(404, "not_found");
  if (child !== undefined) return answerChild(state, request, server, child);
  if (method === "GET") return fakeVersioned(state, "servers", server);
  if (request.headers.get("if-match") !== fakeEtagOf(state, id))
    return fakeFailure(412, "precondition_failed");
  if (method === "PATCH") return changeServer(state, request, server);
  return fakeFailure(405, "method_not_allowed");
}
