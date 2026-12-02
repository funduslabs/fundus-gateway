import { eventPrefix } from "../eventPrefix.ts";
import type { EventDefinition } from "../interfaces/EventDefinition.ts";
import { permissions } from "../permissions.ts";
import { eventDataSchemas } from "./eventDataSchemas.ts";

/** SpiceDB name of a tenant-wide permission: `mcp_gateway.read_audit` is `mcp_gateway_read_audit`. */
function spiceDbNameOf(permission: string): string {
  return permission.replaceAll(".", "_");
}

/** Whoever may read servers, tools, prompts and approvals: any console permission (api.md rule 4). */
const SERVER_READERS = [permissions.manageServers, permissions.approveServers, permissions.useKillSwitch].map(
  spiceDbNameOf,
);
const MANAGERS = [spiceDbNameOf(permissions.manageServers)];
const KILL_SWITCH_USERS = [spiceDbNameOf(permissions.useKillSwitch)];
const AUDIT_READERS = [spiceDbNameOf(permissions.readAudit)];
const REIDENTIFIERS = [spiceDbNameOf(permissions.reidentifyAudit)];

type ShortType = keyof typeof eventDataSchemas;

/** Actor and audience of every event type, keyed by the type without the prefix. */
const DEFINITIONS: Record<ShortType, Omit<EventDefinition, "data">> = {
  server_registered: { actor: "accountable", audience: SERVER_READERS },
  server_updated: { actor: "accountable", audience: SERVER_READERS },
  server_credentials_changed: { actor: "accountable", audience: SERVER_READERS },
  server_removed: { actor: "accountable", audience: SERVER_READERS },
  server_approved: { actor: "accountable", audience: SERVER_READERS },
  server_rejected: { actor: "accountable", audience: SERVER_READERS },
  server_blocked: { actor: "accountable", audience: SERVER_READERS },
  server_unblocked: { actor: "accountable", audience: SERVER_READERS },
  server_observe_mode_changed: { actor: "accountable", audience: SERVER_READERS },
  tool_definition_changed: { actor: "accountable", audience: SERVER_READERS },
  tool_approved: { actor: "accountable", audience: SERVER_READERS },
  tool_rejected: { actor: "accountable", audience: SERVER_READERS },
  prompt_definition_changed: { actor: "accountable", audience: SERVER_READERS },
  prompt_approved: { actor: "accountable", audience: SERVER_READERS },
  prompt_rejected: { actor: "accountable", audience: SERVER_READERS },
  virtual_server_created: { actor: "accountable", audience: MANAGERS },
  virtual_server_updated: { actor: "accountable", audience: MANAGERS },
  virtual_server_deleted: { actor: "accountable", audience: MANAGERS },
  permission_granted: { actor: "accountable", audience: MANAGERS },
  permission_revoked: { actor: "accountable", audience: MANAGERS },
  kill_switch_triggered: { actor: "accountable", audience: KILL_SWITCH_USERS },
  kill_switch_released: { actor: "accountable", audience: KILL_SWITCH_USERS },
  connection_created: { actor: "pseudonymous", audience: AUDIT_READERS },
  connection_revoked: { actor: "pseudonymous", audience: AUDIT_READERS },
  audit_records_exported: { actor: "accountable", audience: AUDIT_READERS },
  audit_records_expired: { actor: "accountable", audience: AUDIT_READERS },
  tenant_data_purged: { actor: "accountable", audience: AUDIT_READERS },
  reidentification_requested: { actor: "accountable", audience: REIDENTIFIERS },
  reidentification_approved: { actor: "accountable", audience: REIDENTIFIERS },
  reidentification_rejected: { actor: "accountable", audience: REIDENTIFIERS },
  reidentification_closed: { actor: "accountable", audience: REIDENTIFIERS },
  pseudonym_reidentified: { actor: "accountable", audience: REIDENTIFIERS },
  tool_called: { actor: "pseudonymous", audience: AUDIT_READERS },
  tool_denied: { actor: "pseudonymous", audience: AUDIT_READERS },
  prompt_retrieved: { actor: "pseudonymous", audience: AUDIT_READERS },
  prompt_denied: { actor: "pseudonymous", audience: AUDIT_READERS },
  resource_read: { actor: "pseudonymous", audience: AUDIT_READERS },
  resource_denied: { actor: "pseudonymous", audience: AUDIT_READERS },
  completion_requested: { actor: "pseudonymous", audience: AUDIT_READERS },
  completion_denied: { actor: "pseudonymous", audience: AUDIT_READERS },
};

/**
 * Every event type the gateway emits (ADR G-0014: `mcp_gateway.<snake_resource>_<past_tense>`),
 * with the zod schema of its `data`, whether its actor is pseudonymised,
 * and who sees it in realtime. Every state change of the gateway emits
 * exactly one of them (ADR G-0011 §8.2). Adding a type is a minor change of
 * this package; removing one or narrowing its `data` is a major one.
 */
export const eventCatalogue = Object.fromEntries(
  Object.entries(eventDataSchemas).map(([type, data]) => [
    `${eventPrefix}.${type}`,
    { data, ...DEFINITIONS[type as ShortType] },
  ]),
) as {
  [TType in ShortType as `${typeof eventPrefix}.${TType}`]: EventDefinition<(typeof eventDataSchemas)[TType]>;
};
