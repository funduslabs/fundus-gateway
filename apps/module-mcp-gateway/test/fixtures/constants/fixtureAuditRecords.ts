import type { IAuditRecord } from "@fundusstack/mcp-gateway-sdk";
import type { FixtureTool } from "../interfaces/FixtureTool.ts";
import { fixtureId } from "../services/fixtureId.ts";
import { minutesAgo } from "../services/minutesAgo.ts";
import { fixtureTools as tools } from "./fixtureTools.ts";
import { pseudonyms } from "./pseudonyms.ts";

/** The explanation of each rule, as the gateway words it. */
const explanations: Record<
  IAuditRecord["explanation"]["rule"],
  Omit<IAuditRecord["explanation"], "rule" | "permission">
> = {
  granted: { summary: "The caller holds the permission.", nextStep: null },
  observe_mode: {
    summary: "Allowed only because the server is in observe mode; enforcement would have denied it.",
    nextStep:
      "Grant the permission (mcp-gateway.manage_servers), or the call is denied once observe mode ends.",
  },
  permission_missing: {
    summary: "The caller does not hold the permission.",
    nextStep: "Grant it (mcp-gateway.manage_servers); the catalog shows the caller what they may use.",
  },
  awaiting_approval: {
    summary: "The item awaits re-approval.",
    nextStep: "Approve it (mcp-gateway.approve_servers).",
  },
  stopped: {
    summary: "Stopped by an administrator: a kill switch or a blocked server.",
    nextStep:
      "Release the kill switch (mcp-gateway.use_kill_switch) or unblock the server (mcp-gateway.approve_servers).",
  },
  server_unchecked: { summary: "The server was not reached.", nextStep: "Make the server reachable." },
  connection_missing: {
    summary: "The caller has not connected their account.",
    nextStep: "Connect it under My connections.",
  },
  invalid_request: { summary: "The request was invalid.", nextStep: "Correct it in the client." },
  input_refused: {
    summary: "The server asked for input.",
    nextStep: "Ask the server's owner to change the tool.",
  },
};

/** The relationships of an audit record of a call of `of` through the virtual server. */
function relationshipsOf(of: FixtureTool, virtualServerId: string) {
  return { virtualServerId, serverId: of.serverId, toolId: of.id, promptId: null };
}

/** An audit record of a tool call. */
function auditRecord(
  number: number,
  minutes: number,
  of: FixtureTool,
  caller: Pick<IAuditRecord, "principalType" | "principal" | "client">,
  decision: IAuditRecord["decision"],
  rule: IAuditRecord["explanation"]["rule"],
  virtualServerId: string,
): IAuditRecord {
  const startedAt = minutesAgo(minutes);
  const outcome = decision === "denied" ? "denied" : "succeeded";
  return {
    id: fixtureId("aud", number),
    tenantId: "ten_test",
    startedAt,
    finishedAt: startedAt,
    ...caller,
    method: "tools/call",
    itemType: "tool",
    exposedName: of.exposedName,
    upstreamName: of.name,
    definitionHash: of.definitionHash,
    decision,
    reason: rule === "observe_mode" ? "permission_missing" : rule,
    permission: "mcp_gateway/tool#call",
    credentialKind: decision === "denied" ? null : "personal",
    outcome,
    errorCode: decision === "denied" ? -31001 : null,
    isUpstreamError: false,
    rounds: 1,
    inputRequests: [],
    durationMs: decision === "denied" ? 3 : 240,
    upstreamDurationMs: decision === "denied" ? null : 220,
    requestBytes: 120,
    responseBytes: decision === "denied" ? null : 2048,
    explanation: { rule, permission: "mcp_gateway/tool#call", ...explanations[rule] },
    ...relationshipsOf(of, virtualServerId),
  };
}

/** A person of the audit log, by pseudonym, through the client of its label. */
function person(index: 0 | 1 | 2) {
  return {
    principalType: "user",
    principal: pseudonyms[index],
    client: `Client ${(index % 2) + 1}`,
  } as const;
}

const supportDesk = fixtureId("vsr", 1);
const engineering = fixtureId("vsr", 2);

/** Calls of the last hours: blocked, observed and allowed, by three people and the release bot. */
export const fixtureAuditRecords: IAuditRecord[] = [
  auditRecord(1, 15, tools[0], person(0), "denied", "permission_missing", supportDesk),
  auditRecord(2, 40, tools[1], person(1), "allowed", "granted", supportDesk),
  auditRecord(3, 65, tools[3], person(0), "observed", "observe_mode", supportDesk),
  auditRecord(4, 90, tools[2], person(2), "denied", "stopped", engineering),
  auditRecord(
    5,
    120,
    tools[0],
    { principalType: "service_account", principal: fixtureId("sac", 1), client: null },
    "allowed",
    "granted",
    supportDesk,
  ),
  auditRecord(6, 180, tools[7], person(1), "denied", "awaiting_approval", supportDesk),
  // Still running: listed, but not exported until it ends.
  {
    ...auditRecord(7, 5, tools[4], person(1), "allowed", "granted", supportDesk),
    finishedAt: null,
    outcome: null,
    durationMs: null,
    upstreamDurationMs: null,
    responseBytes: null,
  },
];
