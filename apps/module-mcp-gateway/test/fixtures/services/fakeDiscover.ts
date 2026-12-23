import type { IApproval, IServer } from "@fundusstack/mcp-gateway-sdk";
import type { FixtureTool } from "../interfaces/FixtureTool.ts";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { testPrincipal as me } from "../constants/testPrincipal.ts";
import { definitionOf } from "./definitionOf.ts";
import { fakeDecide } from "./fakeDecide.ts";
import { fakeNextId } from "./fakeNextId.ts";
import { fakeNow as now } from "./fakeNow.ts";

/** The tool `search` a registered server lists, awaiting approval. */
function searchToolOf(state: IFakeGatewayState, server: IServer): FixtureTool {
  return {
    id: fakeNextId(state, "tol"),
    serverId: server.id,
    name: "search",
    exposedName: `${server.prefix}__search`,
    title: null,
    description: "Finds issues.",
    inputSchema: { type: "object" },
    outputSchema: null,
    annotations: null,
    status: "pending_approval",
    definitionHash: "a".repeat(64),
    approvedDefinitionHash: null,
    approvedAt: null,
    createdAt: now(),
    updatedAt: now(),
  };
}

/**
 * Lists the tool `search` of a server and opens its approval request.
 * @param state The fake gateway's state.
 * @param server The server whose tools were discovered.
 */
export function fakeDiscover(state: IFakeGatewayState, server: IServer): void {
  const tool = searchToolOf(state, server);
  const id = tool.id;
  state.tools.set(id, tool);
  const approval: IApproval = {
    id: fakeNextId(state, "apv"),
    subject: { type: "servers", id: server.id },
    subjectType: "servers",
    status: "pending",
    requester: me,
    author: state.isSecondApproverRequired ? me : null,
    reason: "The server was registered.",
    policy: {
      requiredApprovals: 1,
      separation: state.isSecondApproverRequired ? "four_eyes" : "none",
      decisionReason: "rejection",
    },
    snapshot: {
      url: server.url,
      credentialMode: server.credentialMode,
      tools: [
        {
          id,
          name: tool.name,
          exposedName: tool.exposedName,
          definition: definitionOf(tool),
          definitionHash: tool.definitionHash,
        },
      ],
    },
    warnings: [],
    findings: [],
    decisions: [],
    createdAt: now(),
    closedAt: null,
    closedBy: null,
    withdrawalReason: null,
  };
  state.approvals.set(approval.id, approval);
  if (state.options.registrantMayApprove === true && !state.isSecondApproverRequired)
    fakeDecide(state, approval, "approved", undefined);
}
