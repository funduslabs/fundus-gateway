import type { IAuditRecordRow } from "../../../interfaces/IAuditRecordRow.ts";
import { OCSF } from "../constants/OCSF.ts";
import { auditExplanationOf } from "./auditExplanationOf.ts";
import { auditRecordFieldsOf } from "./auditRecordFieldsOf.ts";
import type { IAuditRecordFields } from "../interfaces/IAuditRecordFields.ts";
import { ocsfActorOf } from "./ocsfActorOf.ts";
import { ocsfApiOf } from "./ocsfApiOf.ts";
import { withoutUnknownMembers } from "./withoutUnknownMembers.ts";

/** OCSF activity of each method: reading a prompt or resource is `Read` (2), the others `Other` (99). */
const ACTIVITIES: Readonly<Record<string, { readonly id: number; readonly name: string }>> = {
  "tools/call": { id: 99, name: "Call" },
  "prompts/get": { id: 2, name: "Read" },
  "resources/read": { id: 2, name: "Read" },
  "completion/complete": { id: 99, name: "Complete" },
};

/**
 * Security Control profile: the action the gateway took (`Allowed`,
 * `Denied`, `Observed`), what became of the call (`Allowed`, `Blocked`,
 * `Detected` for an observed would-be denial) and a severity that rises
 * with it.
 */
const DECISIONS: Readonly<
  Record<
    "allowed" | "observed" | "denied",
    {
      readonly action: readonly [number, string];
      readonly disposition: readonly [number, string];
      readonly severity: readonly [number, string];
    }
  >
> = {
  allowed: { action: [1, "Allowed"], disposition: [1, "Allowed"], severity: [1, "Informational"] },
  observed: { action: [3, "Observed"], disposition: [15, "Detected"], severity: [2, "Low"] },
  denied: { action: [2, "Denied"], disposition: [2, "Blocked"], severity: [3, "Medium"] },
};

/** OCSF status of an outcome: `Success` (1), `Failure` (2), or `Unknown` (0) for a call whose end is unknown. */
function statusOf(outcome: string | null): readonly [number, string] {
  if (outcome === "succeeded") return [1, "Success"];
  return outcome === "unknown" || outcome === null ? [0, "Unknown"] : [2, "Failure"];
}

/**
 * The `resources` of an OCSF event: the virtual server, the server and the item, each when known.
 *
 * @param row - The audit record.
 * @returns The resources, the virtual server first.
 */
function resourcesOf(row: IAuditRecordRow): Record<string, unknown>[] {
  return [
    { uid: row.virtualServerId, type: "virtual_server" },
    ...(row.serverId === null ? [] : [{ uid: row.serverId, type: "server" }]),
    ...(row.itemId === null
      ? []
      : [withoutUnknownMembers({ uid: row.itemId, name: row.exposedName ?? undefined, type: row.itemType })]),
  ];
}

/**
 * The `unmapped` of an OCSF event: the fields of the audit record without an OCSF attribute, under their names there.
 *
 * @param fields - The fields of the audit record.
 * @returns The unmapped object without its unknown members.
 */
function unmappedOf(fields: IAuditRecordFields): Record<string, unknown> {
  return withoutUnknownMembers({
    principalType: fields.principalType,
    decision: fields.decision,
    reason: fields.reason,
    outcome: fields.outcome,
    itemType: fields.itemType,
    upstreamName: fields.upstreamName,
    definitionHash: fields.definitionHash,
    credentialKind: fields.credentialKind,
    isUpstreamError: fields.isUpstreamError,
    rounds: fields.rounds,
    inputRequests: fields.inputRequests,
    upstreamDurationMs: fields.upstreamDurationMs,
    requestBytes: fields.requestBytes,
    responseBytes: fields.responseBytes,
  });
}

/**
 * The `metadata` of an OCSF event: the schema version and profiles, the product, the record and its tenant.
 *
 * @param row - The audit record.
 * @returns The metadata object.
 */
function metadataOf(row: IAuditRecordRow): Record<string, unknown> {
  return {
    version: OCSF.version,
    profiles: [...OCSF.profiles],
    product: { name: "Fundus MCP Gateway", vendor_name: "Fundus", uid: "mcp-gateway" },
    uid: row.id,
    tenant_uid: row.tenantId,
    log_name: "audit",
  };
}

/**
 * One OCSF API Activity event (class 6003, OCSF 1.10.0, profile Security
 * Control) of an audit record. The
 * actor is the pseudonym (`actor.user.uid`) with the principal type kept,
 * never a user id; the client is named by its label (`src_endpoint.name`
 * is "Client 2", "Console", or `none` for a call without a client), never by its id
 * or registered name, as in the audit API. Fields without an
 * OCSF attribute are in `unmapped` under their names in the audit record, so the
 * export holds the same fields as the JSON export.
 *
 * @param row - The audit record to export.
 * @returns The event's object without its unknown attributes, before it is serialised as JSON.
 */
export function ocsfApiActivityOf(row: IAuditRecordRow): Record<string, unknown> {
  const fields = auditRecordFieldsOf(row);
  const activity = ACTIVITIES[row.method] ?? { id: 99, name: "Other" };
  const decision = DECISIONS[fields.decision];
  const [statusId, status] = statusOf(row.outcome);
  const startTime = row.startedAt.getTime();
  return withoutUnknownMembers({
    activity_id: activity.id,
    activity_name: activity.name,
    category_uid: OCSF.categoryUid,
    category_name: OCSF.categoryName,
    class_uid: OCSF.classUid,
    class_name: OCSF.className,
    type_uid: OCSF.classUid * 100 + activity.id,
    type_name: `${OCSF.className}: ${activity.name}`,
    time: startTime,
    start_time: startTime,
    end_time: row.finishedAt?.getTime(),
    duration: row.durationMs,
    severity_id: decision.severity[0],
    severity: decision.severity[1],
    status_id: statusId,
    status,
    status_code: row.errorCode === null ? undefined : String(row.errorCode),
    status_detail: row.outcome,
    action_id: decision.action[0],
    action: decision.action[1],
    disposition_id: decision.disposition[0],
    disposition: decision.disposition[1],
    message: auditExplanationOf(row).summary,
    actor: ocsfActorOf(row),
    api: ocsfApiOf(row),
    src_endpoint: { name: fields.client ?? "none" },
    resources: resourcesOf(row),
    metadata: metadataOf(row),
    unmapped: unmappedOf(fields),
  });
}
