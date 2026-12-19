import type { IAuditRecordFields } from "../interfaces/IAuditRecordFields.ts";
import type { IAuditRecordRow } from "../../../interfaces/IAuditRecordRow.ts";
import { clientLabelOf } from "../../../services/clientLabelOf.ts";

type IFields = IAuditRecordFields;

/**
 * The fields of a record that the audit API and exports show: never `clientId`, `clientName` or `traceId`. A user is named by the
 * pseudonym the record holds, the client by its label ("Client 2"); nothing here resolves either.
 */
export function auditRecordFieldsOf(row: IAuditRecordRow): IAuditRecordFields {
  return {
    tenantId: row.tenantId,
    startedAt: row.startedAt.toISOString(),
    finishedAt: row.finishedAt?.toISOString() ?? null,
    principalType: row.principalType as IFields["principalType"],
    principal: row.principal,
    client: clientLabelOf(row.clientNumber),
    method: row.method as IFields["method"],
    itemType: row.itemType as IFields["itemType"],
    exposedName: row.exposedName,
    upstreamName: row.upstreamName,
    definitionHash: row.definitionHash,
    decision: row.decision as IFields["decision"],
    reason: row.reason as IFields["reason"],
    permission: row.permission,
    credentialKind: row.credentialKind as IFields["credentialKind"],
    outcome: row.outcome as IFields["outcome"],
    errorCode: row.errorCode,
    upstreamError: row.upstreamError,
    rounds: row.rounds,
    inputRequests: row.inputRequests as IFields["inputRequests"],
    durationMs: row.durationMs,
    upstreamDurationMs: row.upstreamDurationMs,
    requestBytes: row.requestBytes,
    responseBytes: row.responseBytes,
  };
}
