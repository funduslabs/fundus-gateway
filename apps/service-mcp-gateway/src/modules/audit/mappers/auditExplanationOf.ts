import { permissions } from "@funduslabs/mcp-gateway-contracts";
import type { auditRules } from "../auditConstants.ts";
import type { AuditExplanation } from "../interfaces/AuditExplanation.ts";
import type { AuditRecordRow } from "../interfaces/AuditRecordRow.ts";

type Rule = (typeof auditRules)[number];

/** What each rule says, and the next step; `{permission}` is the permission evaluated. */
const EXPLANATIONS: Readonly<Record<Rule, { readonly summary: string; readonly nextStep: string | null }>> = {
  granted: {
    summary: "Allowed: the caller holds {permission} on the item.",
    nextStep: null,
  },
  observe_mode: {
    summary:
      "Allowed only because the server is in observe mode: the caller lacks {permission}, so the call would have been denied.",
    nextStep: `Grant the permission to the caller (${permissions.manageServers}), or leave it missing; once observe mode is switched off (${permissions.approveServers}), such calls are denied.`,
  },
  permission_missing: {
    summary: "Denied: the caller lacks {permission} on the item; no grant gives it to them.",
    nextStep: `Grant the permission to the caller, their team or service account (${permissions.manageServers}); the catalog shows the caller what they may call.`,
  },
  awaiting_approval: {
    summary:
      "Denied: the item or its server awaits approval, or its definition changed and awaits re-approval.",
    nextStep: `Approve the server or the item's current definition under approvals (${permissions.approveServers}).`,
  },
  stopped: {
    summary:
      "Denied: stopped by an administrator, through a kill switch on the item, its server or the caller, or by blocking the server.",
    nextStep: `Holders of ${permissions.useKillSwitch} see the active kill switches and release them; a blocked server is unblocked with ${permissions.approveServers}. Both keep their reason.`,
  },
  server_unchecked: {
    summary: "Denied: the gateway has not reached the item's server in its recent checks.",
    nextStep:
      "Make the server reachable for the gateway (operators see its last check on the server); the call can be repeated once a check succeeded.",
  },
  connection_missing: {
    summary:
      "Denied: the server needs the caller's own account at the target system, and the caller has not connected it.",
    nextStep: "The caller connects their account under My connections and calls again.",
  },
  invalid_request: {
    summary:
      "Denied: the request was invalid, for example arguments that do not match the item's schema or an item no longer offered.",
    nextStep: "Correct the request in the MCP client, or remove the item from the virtual server.",
  },
  input_refused: {
    summary:
      "Denied: the server asked the client for input during the call, which the gateway does not pass on.",
    nextStep: "Ask the server's owner to offer the tool without asking for input during the call.",
  },
};

/** What the outcome adds to an allowed or observed call that did not succeed. */
const OUTCOMES: Readonly<Record<string, string>> = {
  failed: "The call then failed: the target system returned an error or could not be reached.",
  timed_out: "The call then timed out waiting for the target system.",
  cancelled: "The call was then cancelled by the client.",
  abandoned: "The client then went away before the call ended.",
  unknown: "How the call ended is unknown: the gateway lost track of it.",
};

/**
 * Why a call was decided as it was, which permission was evaluated, and the
 * next step ("why was this blocked?"). A `stopped` record does not say
 * which kill switch or block applied, nor its reason (ADR 0003 §1); the
 * explanation says "stopped by an administrator", as the client's error
 * does.
 */
export function auditExplanationOf(row: AuditRecordRow): AuditExplanation {
  const rule: Rule = row.decision === "observed" ? "observe_mode" : (row.reason as Rule);
  const explanation = EXPLANATIONS[rule];
  const permission = row.permission ?? "the permission";
  const ending = row.decision === "denied" || row.outcome === null ? undefined : OUTCOMES[row.outcome];
  return {
    rule,
    permission: row.permission,
    summary: [explanation.summary.replaceAll("{permission}", permission), ending].filter(Boolean).join(" "),
    nextStep: explanation.nextStep,
  };
}
