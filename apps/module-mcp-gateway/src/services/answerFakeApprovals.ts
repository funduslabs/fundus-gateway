import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeApprovalResource } from "./fakeApprovalResource.ts";
import { fakeDecide } from "./fakeDecide.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeFailure } from "./fakeFailure.ts";

/** `GET /v1/approvals`, filtered by status, subject and subject type, newest first. */
function listApprovals(state: IFakeGatewayState, query: URLSearchParams): Response {
  const statuses = query.get("filter[status]")?.split(",");
  const subjects = query.get("filter[subject]")?.split(",");
  const subjectTypes = query.get("filter[subjectType]")?.split(",");
  const items = [...state.approvals.values()]
    .filter((approval) => statuses === undefined || statuses.includes(approval.status))
    .filter((approval) => subjects === undefined || subjects.includes(approval.subject.id))
    .filter((approval) => subjectTypes === undefined || subjectTypes.includes(approval.subjectType))
    .toSorted((left, right) => right.createdAt.localeCompare(left.createdAt));
  return fakeDocument({ data: items.map(fakeApprovalResource), links: { next: null, prev: null } });
}

/**
 * The answers below `/v1/approvals`.
 * @param state The fake gateway's state.
 * @param request The request.
 * @param path The path below the collection.
 * @param query The request's query.
 * @returns The answer.
 */
export async function answerFakeApprovals(
  state: IFakeGatewayState,
  request: Request,
  path: string,
  query: URLSearchParams,
): Promise<Response> {
  if (path === "" && request.method === "GET") return listApprovals(state, query);
  const [, id = "", action] = /^\/([^/]+)(?:\/(approve|reject))?$/u.exec(path) ?? [];
  const approval = state.approvals.get(id);
  if (approval === undefined) return fakeFailure(404, "not_found");
  if (action === undefined && request.method === "GET")
    return fakeDocument({ data: fakeApprovalResource(approval) });
  if (action !== undefined && request.method === "POST") {
    const text = await request.text();
    const reason =
      text === "" ? undefined : (JSON.parse(text) as { meta?: { reason?: string } }).meta?.reason;
    return fakeDecide(state, approval, action === "approve" ? "approved" : "rejected", reason);
  }
  return fakeFailure(405, "method_not_allowed");
}
