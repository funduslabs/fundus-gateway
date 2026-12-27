import type { IAuditRecordRow } from "../../../interfaces/IAuditRecordRow.ts";
import { withoutUnknownMembers } from "./withoutUnknownMembers.ts";

/**
 * The `response` of an OCSF `api`: the error code and, for a denial, the
 * reason; none for a call that was neither denied nor failed with a code.
 *
 * @param row - The audit record.
 * @returns The response's object, or `undefined`.
 */
function responseOf(row: IAuditRecordRow): Record<string, unknown> | undefined {
  if (row.errorCode === null && row.decision !== "denied") return undefined;
  return withoutUnknownMembers({
    code: row.errorCode ?? undefined,
    error: row.decision === "denied" ? row.reason : undefined,
  });
}

/**
 * The `api` of an OCSF API Activity event: the method, the record's id as
 * the request, the server as the service and the response.
 *
 * @param row - The audit record.
 * @returns The api's object without its unknown attributes.
 */
export function ocsfApiOf(row: IAuditRecordRow): Record<string, unknown> {
  return withoutUnknownMembers({
    operation: row.method,
    request: { uid: row.id },
    service: row.serverId === null ? undefined : { uid: row.serverId },
    response: responseOf(row),
  });
}
