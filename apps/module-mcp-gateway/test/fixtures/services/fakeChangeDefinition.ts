import type { IApproval } from "@fundusstack/mcp-gateway-sdk";
import type { FixtureTool } from "../interfaces/FixtureTool.ts";
import type { IFakeGatewayState } from "../interfaces/IFakeGatewayState.ts";
import { definitionOf } from "./definitionOf.ts";
import { fakeNextId } from "./fakeNextId.ts";
import { fakeNow as now } from "./fakeNow.ts";

/** The tool with a new description, `changed`, with the hash of its new definition. */
function changedToolOf(tool: FixtureTool, description: string): FixtureTool {
  return {
    ...tool,
    description,
    status: "changed",
    definitionHash: Array.from(description)
      .reduce((hash, character) => (hash * 31 + character.charCodeAt(0)) % 1e15, 7)
      .toString(16)
      .padStart(64, "b"),
    updatedAt: now(),
  };
}

/** Withdraws the open requests about the tool: a newer definition replaces them. */
function withdrawOpenRequests(state: IFakeGatewayState, toolId: string): void {
  for (const open of state.approvals.values())
    if (open.subject.id === toolId && open.status === "pending")
      state.approvals.set(open.id, {
        ...open,
        status: "withdrawn",
        closedAt: now(),
        closedBy: { type: "system", id: "fundus-mcp-gateway" },
        withdrawalReason: "A newer definition of the tool replaces it.",
      });
}

/** The snapshot of a request about a changed definition: the diff to the pinned one. */
function snapshotOf(
  serverId: string,
  tool: FixtureTool,
  changed: FixtureTool,
  pin: { definition: Record<string, unknown>; definitionHash: string } | null,
): IApproval["snapshot"] {
  return {
    serverId,
    tool: { id: tool.id, name: tool.name, exposedName: tool.exposedName },
    change: pin === null ? "added" : "changed",
    previous: pin,
    current: { definition: definitionOf(changed), definitionHash: changed.definitionHash },
    changedFields: pin === null ? [] : ["description"],
  };
}

/**
 * The server with `prefix` lists the tool `name` with a new description, as
 * the gateway's definition check would find it: the tool is `changed` and an
 * approval request with the diff is opened.
 * @param state The fake gateway's state.
 * @param prefix The server's prefix.
 * @param name The tool's name.
 * @param description The tool's new description.
 */
export function fakeChangeDefinition(
  state: IFakeGatewayState,
  prefix: string,
  name: string,
  description: string,
) {
  const server = [...state.servers.values()].find((candidate) => candidate.prefix === prefix);
  const tool = [...state.tools.values()].find(
    (candidate) => candidate.serverId === server?.id && candidate.name === name,
  );
  if (server === undefined || tool === undefined) throw new Error(`No tool ${name} of ${prefix}.`);
  const changed = changedToolOf(tool, description);
  state.tools.set(tool.id, changed);
  // A newer definition withdraws the request of the one before.
  withdrawOpenRequests(state, tool.id);
  const pin = state.pinned.get(tool.id) ?? null;
  const approval: IApproval = {
    id: fakeNextId(state, "apv"),
    subject: { type: "tools", id: tool.id },
    subjectType: "tools",
    status: "pending",
    requester: { type: "system", id: "fundus-mcp-gateway" },
    author: null,
    reason: "The definition of the tool changed.",
    policy: { requiredApprovals: 1, separation: "none", decisionReason: "rejection" },
    snapshot: snapshotOf(server.id, tool, changed, pin),
    warnings: [],
    findings: [],
    decisions: [],
    createdAt: now(),
    closedAt: null,
    closedBy: null,
    withdrawalReason: null,
  };
  state.approvals.set(approval.id, approval);
}
