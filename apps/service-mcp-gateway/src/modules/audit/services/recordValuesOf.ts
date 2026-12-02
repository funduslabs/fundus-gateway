import { createId } from "@funduslabs/core";
import { idPrefixes } from "@funduslabs/mcp-gateway-contracts";
import type { AuditContext } from "../interfaces/AuditContext.ts";
import type { AuditedCall } from "../interfaces/AuditedCall.ts";
import type { CallDecision } from "../interfaces/CallDecision.ts";
import type { CallPrincipal } from "../interfaces/CallPrincipal.ts";
import type { auditRecord } from "../tables/auditRecord.ts";

/** The columns of a new record: who, the call, its decision and the request's trace; `in_flight` until finished. */
export function recordValuesOf(
  context: Pick<AuditContext, "trace">,
  input: { readonly principal: CallPrincipal; readonly call: AuditedCall; readonly decision: CallDecision },
): Omit<typeof auditRecord.$inferInsert, "tenantId"> {
  const { principal, call, decision } = input;
  return {
    id: createId(idPrefixes.auditRecord),
    state: "in_flight",
    startedAt: call.startedAt,
    principalType: principal.type,
    principal: principal.id,
    clientId: principal.clientId ?? null,
    virtualServerId: call.virtualServerId,
    serverId: call.serverId ?? null,
    method: call.method,
    itemType: call.itemType,
    itemId: call.itemId ?? null,
    exposedName: call.exposedName ?? null,
    upstreamName: call.upstreamName ?? null,
    definitionHash: call.definitionHash ?? null,
    decision: decision.decision,
    reason: decision.reason,
    permission: decision.permission ?? null,
    credentialKind: call.credentialKind ?? null,
    requestBytes: call.requestBytes,
    traceId: context.trace.traceId,
  };
}
