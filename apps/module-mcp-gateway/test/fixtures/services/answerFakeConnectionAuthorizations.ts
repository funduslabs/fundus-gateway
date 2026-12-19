import type { IConnectionAuthorization } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeAttributesOf } from "./fakeAttributesOf.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { fakeNextId } from "./fakeNextId.ts";
import { fakeNow } from "./fakeNow.ts";
import { fakeResource } from "./fakeResource.ts";

/**
 * `POST /v1/connection-authorizations` for a server of the catalog whose
 * tools need a personal connection; the session's connection to it is
 * made at once, as if the person signed in at the target system.
 * @param state The fake gateway's state.
 * @param request The request.
 * @returns The answer.
 */
export async function answerFakeConnectionAuthorizations(
  state: IFakeGatewayState,
  request: Request,
): Promise<Response> {
  const { serverId } = (await fakeAttributesOf(request)) as { serverId: string };
  const tool = state.fixtures.catalog
    .flatMap((entry) => entry.tools)
    .find((candidate) => candidate.serverId === serverId);
  if (tool === undefined) return fakeFailure(404, "not_found");
  if (tool.connection === "not_required") return fakeFailure(409, "connection_not_required");
  for (const [id, connection] of state.connections)
    if (connection.serverId === serverId) state.connections.delete(id);
  const id = fakeNextId(state, "mcn");
  state.connections.set(id, {
    id,
    serverId,
    serverName: tool.serverName,
    status: "active",
    connectedAt: fakeNow(),
    lastUsedAt: null,
    scopes: null,
  });
  const authorization: IConnectionAuthorization = {
    id: fakeNextId(state, "mca"),
    serverId,
    authorizationUrl: `https://auth.example.com/authorize?state=${id}`,
    expiresAt: new Date(Date.now() + 600_000).toISOString(),
  };
  return fakeDocument({ data: fakeResource("connection-authorizations", authorization) }, 201);
}
