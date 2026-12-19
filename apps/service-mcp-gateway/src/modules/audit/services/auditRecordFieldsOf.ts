import type { AuditRecordFields } from "../interfaces/AuditRecordFields.ts";
import type { AuditRecordRow } from "../../../interfaces/AuditRecordRow.ts";
import { clientLabelOf } from "../../../services/clientLabelOf.ts";

type Fields = AuditRecordFields;

/**
 * The fields of a record that the audit API and exports show: never `clientId`, `clientName` or `traceId`. A user is named by the
 * pseudonym the record holds, the client by its label ("Client 2"); nothing here resolves either.
 */
export function auditRecordFieldsOf(row: AuditRecordRow): AuditRecordFields {
  return {
    tenantId: row.tenantId,
    startedAt: row.startedAt.toISOString(),
    finishedAt: row.finishedAt?.toISOString() ?? null,
    principalType: row.principalType as Fields["principalType"],
    principal: row.principal,
    client: clientLabelOf(row.clientNumber),
    method: row.method as Fields["method"],
    itemType: row.itemType as Fields["itemType"],
    exposedName: row.exposedName,
    upstreamName: row.upstreamName,
    definitionHash: row.definitionHash,
    decision: row.decision as Fields["decision"],
    reason: row.reason as Fields["reason"],
    permission: row.permission,
    credentialKind: row.credentialKind as Fields["credentialKind"],
    outcome: row.outcome as Fields["outcome"],
    errorCode: row.errorCode,
    upstreamError: row.upstreamError,
    rounds: row.rounds,
    inputRequests: row.inputRequests as Fields["inputRequests"],
    durationMs: row.durationMs,
    upstreamDurationMs: row.upstreamDurationMs,
    requestBytes: row.requestBytes,
    responseBytes: row.responseBytes,
  };
}
