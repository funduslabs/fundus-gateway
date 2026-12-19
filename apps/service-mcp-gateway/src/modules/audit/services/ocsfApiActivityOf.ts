import type { IAuditRecordRow } from "../../../interfaces/IAuditRecordRow.ts";
import { OCSF } from "../constants/OCSF.ts";
import { auditExplanationOf } from "./auditExplanationOf.ts";
import { auditRecordFieldsOf } from "./auditRecordFieldsOf.ts";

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

/** Drops the members whose value is `null` or `undefined`; OCSF leaves unknown attributes out. */
function present(value: Readonly<Record<string, unknown>>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(value).filter(([, member]) => member !== null && member !== undefined),
  );
}

/**
 * One OCSF API Activity event (class 6003, OCSF 1.10.0, profile Security
 * Control) of an audit record. The
 * actor is the pseudonym (`actor.user.uid`) with the principal type kept,
 * never a user id; the client is named by its label (`src_endpoint.name`
 * is "Client 2", or `none` for a call without a client), never by its id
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
  return present({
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
    actor: present({
      user:
        row.principalType === "user"
          ? { uid: row.principal, type_id: 1, type: "User" }
          : { uid: row.principal, type_id: 4, type: "Service" },
      authorizations:
        row.permission === null
          ? undefined
          : [{ decision: row.decision, policy: { uid: row.permission, name: row.permission } }],
    }),
    api: present({
      operation: row.method,
      request: { uid: row.id },
      service: row.serverId === null ? undefined : { uid: row.serverId },
      response:
        row.errorCode === null && row.decision !== "denied"
          ? undefined
          : present({
              code: row.errorCode ?? undefined,
              error: row.decision === "denied" ? row.reason : undefined,
            }),
    }),
    src_endpoint: { name: fields.client ?? "none" },
    resources: [
      { uid: row.virtualServerId, type: "virtual_server" },
      ...(row.serverId === null ? [] : [{ uid: row.serverId, type: "server" }]),
      ...(row.itemId === null
        ? []
        : [present({ uid: row.itemId, name: row.exposedName ?? undefined, type: row.itemType })]),
    ],
    metadata: {
      version: OCSF.version,
      profiles: [...OCSF.profiles],
      product: { name: "Fundus MCP Gateway", vendor_name: "Fundus", uid: "mcp-gateway" },
      uid: row.id,
      tenant_uid: row.tenantId,
      log_name: "audit",
    },
    unmapped: present({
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
    }),
  });
}
