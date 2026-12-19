import type { IVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeAttributesOf } from "./fakeAttributesOf.ts";
import { fakeBump } from "./fakeBump.ts";
import { fakeCreateVirtualServer } from "./fakeCreateVirtualServer.ts";
import { fakeEtagOf } from "./fakeEtagOf.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { fakeIdempotent } from "./fakeIdempotent.ts";
import { fakeList } from "./fakeList.ts";
import { fakeNow as now } from "./fakeNow.ts";
import { fakeSelectTools } from "./fakeSelectTools.ts";
import { fakeToolIdsOf } from "./fakeToolIdsOf.ts";
import { fakeVersioned } from "./fakeVersioned.ts";

/** `GET /v1/virtual-servers`, searched by name, slug and description, by name. */
function listVirtualServers(state: IFakeGatewayState, query: URLSearchParams): Response {
  const search = query.get("filter[search]")?.toLowerCase();
  return fakeList(
    "virtual-servers",
    [...state.virtualServers.values()]
      .filter(
        (virtualServer) =>
          search === undefined ||
          [virtualServer.name, virtualServer.slug, virtualServer.description].some((text) =>
            text.toLowerCase().includes(search),
          ),
      )
      .toSorted((left, right) => left.name.localeCompare(right.name)),
  );
}

/** `PATCH /v1/virtual-servers/{id}`: its name, description and selection. */
async function changeVirtualServer(
  state: IFakeGatewayState,
  request: Request,
  virtualServer: IVirtualServer,
) {
  const attributes = await fakeAttributesOf(request);
  const toolIds = fakeToolIdsOf(attributes);
  const selection =
    toolIds === undefined ? virtualServer.tools : fakeSelectTools(state, toolIds, virtualServer.tools);
  if (selection instanceof Response) return selection;
  const changed: IVirtualServer = {
    ...virtualServer,
    name: ((attributes["name"] as string | undefined) ?? virtualServer.name).trim(),
    description: (attributes["description"] as string | undefined) ?? virtualServer.description,
    tools: selection,
    updatedAt: now(),
  };
  state.virtualServers.set(changed.id, changed);
  fakeBump(state, changed.id);
  return fakeVersioned(state, "virtual-servers", changed);
}

/**
 * The answers below `/v1/virtual-servers`.
 * @param state The fake gateway's state.
 * @param request The request.
 * @param path The path below the collection.
 * @param query The request's query.
 * @returns The answer.
 */
export async function answerFakeVirtualServers(
  state: IFakeGatewayState,
  request: Request,
  path: string,
  query: URLSearchParams,
): Promise<Response> {
  const method = request.method;
  if (path === "" && method === "GET") return listVirtualServers(state, query);
  if (path === "" && method === "POST")
    return fakeIdempotent(state, request, (body) => fakeCreateVirtualServer(state, body));
  const virtualServer = state.virtualServers.get(path.slice(1));
  if (virtualServer === undefined) return fakeFailure(404, "not_found");
  if (method === "GET") return fakeVersioned(state, "virtual-servers", virtualServer);
  if (request.headers.get("if-match") !== fakeEtagOf(state, virtualServer.id))
    return fakeFailure(412, "precondition_failed");
  if (method === "DELETE") {
    state.virtualServers.delete(virtualServer.id);
    return new Response(null, { status: 204 });
  }
  return changeVirtualServer(state, request, virtualServer);
}
