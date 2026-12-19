import type { IReidentification } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { fakeNow } from "./fakeNow.ts";
import { fakeReidentificationResource } from "./fakeReidentificationResource.ts";
import { fakeSession } from "./fakeSession.ts";

/**
 * `POST /v1/reidentifications/{id}/approve|reject` with four eyes: a reason,
 * and never by the requester.
 * @param state The fake gateway's state.
 * @param request The request.
 * @param item The re-identification to decide.
 * @param approved Whether it is approved.
 * @returns The answer.
 */
export async function decideFakeReidentification(
  state: IFakeGatewayState,
  request: Request,
  item: IReidentification,
  approved: boolean,
): Promise<Response> {
  const reason = ((await request.json()) as { meta?: { reason?: string } }).meta?.reason ?? "";
  if (reason.trim() === "") return fakeFailure(400, "invalid_request", "/meta/reason");
  if (item.requester.id === state.caller) return fakeFailure(409, "approver_is_requester");
  if (item.status !== "requested") return fakeFailure(409, "approval_already_decided");
  const decidedAt = fakeNow();
  const decided: IReidentification = {
    ...item,
    status: approved ? "approved" : "rejected",
    decision: {
      approver: fakeSession(state),
      outcome: approved ? "approved" : "rejected",
      comment: reason,
      decidedAt,
    },
    approvedAt: approved ? decidedAt : null,
    closedAt: approved ? null : decidedAt,
    expiresAt: approved ? new Date(Date.parse(decidedAt) + 24 * 60 * 60 * 1000).toISOString() : null,
  };
  state.reidentifications.set(item.id, decided);
  return fakeDocument({ data: fakeReidentificationResource(decided) });
}
