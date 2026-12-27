import type { IAuditContext } from "../interfaces/IAuditContext.ts";
import type { IAuditedCall } from "../interfaces/IAuditedCall.ts";
import type { ICallDecision } from "../interfaces/ICallDecision.ts";
import type { ICallPrincipal } from "../interfaces/ICallPrincipal.ts";
import type { auditRecord } from "../tables/auditRecord.ts";
import { createUuidV7 } from "./createUuidV7.ts";

/**
 * The columns of a new record: who, the call, its decision and the request's trace; `in_flight` until finished.
 *
 * @param context - The request's trace context.
 * @param input - The principal the record names, the call and the decision on it.
 * @returns The columns with a fresh ID and `null` for what the call does not name, without the tenant.
 */
export function recordValuesOf(
  context: Pick<IAuditContext, "trace">,
  input: {
    readonly principal: ICallPrincipal;
    readonly call: IAuditedCall;
    readonly decision: ICallDecision;
  },
): Omit<typeof auditRecord.$inferInsert, "tenantId"> {
  const { principal, call, decision } = input;
  return {
    id: createUuidV7(),
    state: "in_flight",
    startedAt: call.startedAt,
    principalType: principal.type,
    principal: principal.id,
    clientId: principal.clientId ?? null,
    clientNumber: principal.clientNumber ?? null,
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
