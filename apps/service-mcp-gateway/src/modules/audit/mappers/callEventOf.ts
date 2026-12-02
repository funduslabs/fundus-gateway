import type { Actor } from "@funduslabs/core";
import { eventPrefix, type McpGatewayActor } from "@funduslabs/mcp-gateway-contracts";
import { pseudonymousActor } from "@funduslabs/pseudonymization";
import type { AuditRecordRow } from "../interfaces/AuditRecordRow.ts";

/**
 * The one `FundusEvent` of a final record (ADR 0003 §2.5):
 * `mcp_gateway.tool_denied` for a refused call, else
 * `mcp_gateway.tool_called`. A user is the actor by pseudonym only, without
 * `act`; a service account by its id, with the OAuth application acting for
 * it, both as the record holds them. `data` is the allowlist: ids of shared objects, the decision and how
 * the call ended; no client, trace or request id, credential kind or size.
 */
export function callEventOf(row: AuditRecordRow): {
  readonly type: string;
  readonly actor: Actor;
  readonly data: Readonly<Record<string, unknown>>;
} {
  const actor: McpGatewayActor =
    row.principalType === "user"
      ? { type: "user", id: pseudonymousActor(row.principal).id, pseudonymous: true }
      : {
          type: "service_account",
          id: row.principal,
          ...(row.clientId === null ? {} : { act: row.clientId }),
        };
  const denied = row.decision === "denied";
  const data = {
    auditRecordId: row.id,
    virtualServerId: row.virtualServerId,
    serverId: row.serverId ?? undefined,
    method: row.method,
    itemType: row.itemType,
    itemId: row.itemId ?? undefined,
    exposedName: row.exposedName ?? undefined,
    decision: row.decision,
    reason: row.reason,
    permission: row.permission ?? undefined,
    wouldHaveBeenDenied: row.decision === "observed" ? true : undefined,
    outcome: row.outcome,
    errorCode: row.errorCode ?? undefined,
    durationMs: row.durationMs,
  };
  return {
    type: `${eventPrefix}.${denied ? "tool_denied" : "tool_called"}`,
    actor,
    data: Object.fromEntries(Object.entries(data).filter(([, value]) => value !== undefined)),
  };
}
