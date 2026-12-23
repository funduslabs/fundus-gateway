import type { IApproval } from "@fundusstack/mcp-gateway-sdk";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { testPrincipal as me } from "../constants/testPrincipal.ts";
import { definitionOf } from "./definitionOf.ts";
import { fakeApprovalResource } from "./fakeApprovalResource.ts";
import { fakeDocument } from "./fakeDocument.ts";
import { fakeFailure } from "./fakeFailure.ts";
import { fakeNow as now } from "./fakeNow.ts";
import { fakeSetServer } from "./fakeSetServer.ts";

/** Decides what the approval is about: a server with its tools, or a tool. */
function decideSubject(state: IFakeGatewayState, approval: IApproval, outcome: "approved" | "rejected") {
  const { servers, tools, pinned } = state;
  if (approval.subjectType === "servers") {
    const server = servers.get(approval.subject.id);
    if (server !== undefined) fakeSetServer(state, { ...server, status: outcome });
    for (const tool of tools.values())
      if (tool.serverId === approval.subject.id && outcome === "approved") {
        tools.set(tool.id, {
          ...tool,
          status: "approved",
          approvedDefinitionHash: tool.definitionHash,
          approvedAt: now(),
        });
        pinned.set(tool.id, { definition: definitionOf(tool), definitionHash: tool.definitionHash });
      }
  } else {
    const tool = tools.get(approval.subject.id);
    if (tool !== undefined) {
      tools.set(tool.id, {
        ...tool,
        status: outcome,
        ...(outcome === "approved" ? { approvedDefinitionHash: tool.definitionHash, approvedAt: now() } : {}),
      });
      if (outcome === "approved")
        pinned.set(tool.id, { definition: definitionOf(tool), definitionHash: tool.definitionHash });
    }
  }
}

/**
 * `POST /v1/approvals/{id}/approve|reject`: decides it and what it is about.
 * @param state The fake gateway's state.
 * @param approval The approval to decide.
 * @param outcome The decision.
 * @param reason The reason, which a rejection needs, and an approval when the policy says so.
 * @returns The answer.
 */
export function fakeDecide(
  state: IFakeGatewayState,
  approval: IApproval,
  outcome: "approved" | "rejected",
  reason: string | undefined,
): Response {
  if (approval.status !== "pending") return fakeFailure(409, "approval_closed");
  if (approval.author?.id === me.id) return fakeFailure(409, "approver_is_requester");
  if ((outcome === "rejected" || approval.policy.decisionReason === "always") && (reason ?? "").trim() === "")
    return fakeFailure(400, "invalid_request", "/meta/reason");
  const decided: IApproval = {
    ...approval,
    status: outcome,
    decisions: [
      ...approval.decisions,
      {
        approver: me,
        outcome,
        reason: reason ?? null,
        decidedAt: now(),
        isByRequester: approval.requester.id === me.id,
      },
    ],
    closedAt: now(),
    closedBy: me,
  };
  state.approvals.set(approval.id, decided);
  decideSubject(state, approval, outcome);
  return fakeDocument({ data: fakeApprovalResource(decided) });
}
