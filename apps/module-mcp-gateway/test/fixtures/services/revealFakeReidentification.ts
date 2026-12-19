import type { IReidentification } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { fakeNow } from "./fakeNow.ts";
import { fakeReidentificationResource } from "./fakeReidentificationResource.ts";

/**
 * `POST /v1/reidentifications/{id}/reveal`: the identity behind the
 * pseudonym, for the requester of an approved request within its window.
 * @param state The fake gateway's state.
 * @param item The re-identification to reveal.
 * @returns The answer.
 */
export function revealFakeReidentification(state: IFakeGatewayState, item: IReidentification): Response {
  if (item.requester.id !== state.caller) return fakeFailure(403, "not_requester");
  if (item.status === "revealed") return fakeFailure(409, "already_revealed");
  if (item.status !== "approved") return fakeFailure(409, "reidentification_not_approved");
  // Nothing is disclosed late, nor for a person who was deleted.
  if (item.expiresAt === null || Date.parse(item.expiresAt) <= Date.now())
    return fakeFailure(409, "reveal_window_closed");
  const identity = state.fixtures.identities[item.pseudonym];
  if (identity === undefined) {
    state.reidentifications.set(item.id, {
      ...item,
      status: "closed",
      closeReason: "subject_erased",
      closedAt: fakeNow(),
      expiresAt: null,
    });
    return fakeFailure(409, "subject_erased");
  }
  const revealed: IReidentification = { ...item, status: "revealed", revealedAt: fakeNow(), expiresAt: null };
  state.reidentifications.set(item.id, revealed);
  return fakeDocument({
    data: fakeReidentificationResource(revealed),
    meta: {
      identity: {
        ...identity,
        clients: item.auditRecordIds.map((auditRecordId) => ({
          auditRecordId,
          client: state.auditRecords.find((record) => record.id === auditRecordId)?.client ?? null,
          clientId: "app_claude",
          clientName: "Claude",
        })),
      },
    },
  });
}
