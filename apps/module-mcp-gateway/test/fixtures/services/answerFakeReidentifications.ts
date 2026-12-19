import type { IReidentification } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { decideFakeReidentification } from "./decideFakeReidentification.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { fakeFilterOf } from "./fakeFilterOf.ts";
import { fakeNextId } from "./fakeNextId.ts";
import { fakeNow } from "./fakeNow.ts";
import { fakeReidentificationResource } from "./fakeReidentificationResource.ts";
import { revealFakeReidentification } from "./revealFakeReidentification.ts";
import { fakeSession } from "./fakeSession.ts";

/** `GET /v1/reidentifications`, filtered by status, newest first. */
function listReidentifications(state: IFakeGatewayState, query: URLSearchParams): Response {
  const statuses = fakeFilterOf(query, "status");
  const items = [...state.reidentifications.values()]
    .filter((item) => statuses === undefined || statuses.includes(item.status))
    .toSorted((left, right) => right.createdAt.localeCompare(left.createdAt));
  return fakeDocument({ data: items.map(fakeReidentificationResource), links: { next: null, prev: null } });
}

/** The pseudonym the cited records share, or the error answer when the request cannot be made. */
function pseudonymOf(state: IFakeGatewayState, reason: string, ids: readonly string[]): string | Response {
  if (reason.length < 20 || reason.length > 2000)
    return fakeFailure(400, "invalid_request", "/data/attributes/reason");
  const cited = ids.map((id) => state.auditRecords.find((record) => record.id === id));
  if (cited.some((record) => record === undefined)) return fakeFailure(404, "not_found");
  const pseudonym = cited[0]!.principal;
  if (cited.some((record) => record!.principal !== pseudonym))
    return fakeFailure(422, "invalid_request", "/data/relationships/auditRecords");
  if (
    [...state.reidentifications.values()].some(
      (item) => item.pseudonym === pseudonym && item.status === "requested",
    )
  )
    return fakeFailure(409, "reidentification_open");
  return pseudonym;
}

/** `POST /v1/reidentifications`: a request to re-identify the pseudonym of the cited records. */
async function requestReidentification(state: IFakeGatewayState, request: Request): Promise<Response> {
  const body = (await request.json()) as {
    data: { attributes: { reason: string }; relationships: { auditRecords: { data: { id: string }[] } } };
  };
  const reason = body.data.attributes.reason;
  const ids = body.data.relationships.auditRecords.data.map(({ id }) => id);
  const pseudonym = pseudonymOf(state, reason, ids);
  if (pseudonym instanceof Response) return pseudonym;
  const createdAt = fakeNow();
  const requested: IReidentification = {
    id: fakeNextId(state, "rid"),
    status: "requested",
    closeReason: null,
    pseudonym,
    reason,
    requester: fakeSession(state),
    decision: null,
    createdAt,
    approvedAt: null,
    revealedAt: null,
    closedAt: null,
    expiresAt: new Date(Date.parse(createdAt) + 7 * 24 * 60 * 60 * 1000).toISOString(),
    auditRecordIds: ids,
  };
  state.reidentifications.set(requested.id, requested);
  return fakeDocument({ data: fakeReidentificationResource(requested) }, 201);
}

/**
 * The answers below `/v1/reidentifications`, with the four-eyes rules.
 * @param state The fake gateway's state.
 * @param request The request.
 * @param path The path below the collection.
 * @param query The request's query.
 * @returns The answer.
 */
export async function answerFakeReidentifications(
  state: IFakeGatewayState,
  request: Request,
  path: string,
  query: URLSearchParams,
): Promise<Response> {
  if (path === "" && request.method === "GET") return listReidentifications(state, query);
  if (path === "" && request.method === "POST") return requestReidentification(state, request);
  const [, id = "", action] = /^\/([^/]+)(?:\/(approve|reject|reveal))?$/u.exec(path) ?? [];
  const item = state.reidentifications.get(id);
  if (item === undefined) return fakeFailure(404, "not_found");
  if (action === undefined && request.method === "GET")
    return fakeDocument({ data: fakeReidentificationResource(item) });
  if ((action === "approve" || action === "reject") && request.method === "POST")
    return decideFakeReidentification(state, request, item, action === "approve");
  if (action === "reveal" && request.method === "POST") return revealFakeReidentification(state, item);
  return fakeFailure(405, "method_not_allowed");
}
