import type { IVirtualServer } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { fakeNextId } from "./fakeNextId.ts";
import { fakeNow as now } from "./fakeNow.ts";
import { fakeSelectTools } from "./fakeSelectTools.ts";
import { fakeToolIdsOf } from "./fakeToolIdsOf.ts";
import { fakeVersioned } from "./fakeVersioned.ts";

/**
 * `POST /v1/virtual-servers` with the service's rules.
 * @param state The fake gateway's state.
 * @param body The request's body.
 * @returns The answer.
 */
export function fakeCreateVirtualServer(state: IFakeGatewayState, body: string): Response {
  const attributes = (JSON.parse(body) as { data: { attributes: Record<string, unknown> } }).data.attributes;
  const slug = attributes["slug"] as string;
  if ([...state.virtualServers.values()].some((virtualServer) => virtualServer.slug === slug))
    return fakeFailure(409, "virtual_server_slug_taken", "/data/attributes/slug");
  const selection = fakeSelectTools(state, fakeToolIdsOf(attributes) ?? [], []);
  if (selection instanceof Response) return selection;
  const virtualServer: IVirtualServer = {
    id: fakeNextId(state, "vsr"),
    name: (attributes["name"] as string).trim(),
    slug,
    description: (attributes["description"] as string | undefined) ?? "",
    tools: selection,
    createdAt: now(),
    updatedAt: now(),
  };
  state.virtualServers.set(virtualServer.id, virtualServer);
  return fakeVersioned(state, "virtual-servers", virtualServer, 201);
}
