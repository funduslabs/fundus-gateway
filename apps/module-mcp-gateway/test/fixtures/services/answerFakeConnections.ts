import type { IConnection } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeEtagOf } from "./fakeEtagOf.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { fakeResource } from "./fakeResource.ts";

/** The resource object of a connection: its server is a relationship. */
function connectionResource({ serverId, ...connection }: IConnection): unknown {
  return {
    ...(fakeResource("connections", connection) as object),
    relationships: { server: { data: { type: "servers", id: serverId } } },
  };
}

/**
 * The answers below `/v1/connections`: the session's connections, listed,
 * read and revoked with `If-Match`.
 * @param state The fake gateway's state.
 * @param request The request.
 * @param rest The path below the collection.
 * @returns The answer, or `undefined` for a request the fake does not answer.
 */
export function answerFakeConnections(
  state: IFakeGatewayState,
  request: Request,
  rest: string,
): Response | undefined {
  if (request.method === "GET" && rest === "")
    return fakeDocument({
      data: [...state.connections.values()].map(connectionResource),
      links: { next: null, prev: null },
    });
  const id = rest.slice(1);
  const connection = state.connections.get(id);
  if (connection === undefined) return fakeFailure(404, "not_found");
  if (request.method === "GET")
    return fakeDocument({ data: connectionResource(connection) }, 200, {
      etag: fakeEtagOf(state, `connection:${id}`),
    });
  if (request.method === "DELETE") {
    if (request.headers.get("if-match") !== fakeEtagOf(state, `connection:${id}`))
      return fakeFailure(412, "precondition_failed");
    state.connections.delete(id);
    return new Response(null, { status: 204 });
  }
  return undefined;
}
