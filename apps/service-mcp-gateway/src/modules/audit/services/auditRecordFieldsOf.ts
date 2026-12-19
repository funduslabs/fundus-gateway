import type { IAuditRecordFields } from "../interfaces/IAuditRecordFields.ts";
import type { IAuditRecordRow } from "../../../interfaces/IAuditRecordRow.ts";
import { clientLabelOf } from "../../../services/clientLabelOf.ts";
import { auditRecordFieldsSchema } from "../schemas/auditRecordFieldsSchema.ts";

/**
 * The fields of a record that the audit API and exports show: never `clientId`, `clientName` or `traceId`. A user is named by the
 * pseudonym the record holds, the client by its label ("Client 2"); nothing here resolves either. The text columns are
 * parsed into their values, which the table's check constraints already guarantee.
 *
 * @param row - The audit record to show.
 * @returns The shown fields, with times as ISO 8601 strings and the client as its label.
 */
export function auditRecordFieldsOf(row: IAuditRecordRow): IAuditRecordFields {
  return auditRecordFieldsSchema.parse({
    tenantId: row.tenantId,
    startedAt: row.startedAt.toISOString(),
    finishedAt: row.finishedAt?.toISOString() ?? null,
    principalType: row.principalType,
    principal: row.principal,
    client: clientLabelOf(row.clientNumber),
    method: row.method,
    itemType: row.itemType,
    exposedName: row.exposedName,
    upstreamName: row.upstreamName,
    definitionHash: row.definitionHash,
    decision: row.decision,
    reason: row.reason,
    permission: row.permission,
    credentialKind: row.credentialKind,
    outcome: row.outcome,
    errorCode: row.errorCode,
    isUpstreamError: row.isUpstreamError,
    rounds: row.rounds,
    inputRequests: row.inputRequests,
    durationMs: row.durationMs,
    upstreamDurationMs: row.upstreamDurationMs,
    requestBytes: row.requestBytes,
    responseBytes: row.responseBytes,
  });
}
