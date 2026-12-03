import { eventPrefix } from "../eventPrefix.ts";
import type { EventDefinition } from "../interfaces/EventDefinition.ts";
import { permissions } from "../permissions.ts";
import { eventDataSchemas } from "./eventDataSchemas.ts";

/** SpiceDB name of a tenant-wide permission: `mcp_gateway.read_audit` is `mcp_gateway_read_audit`. */
function spiceDbNameOf(permission: string): string {
  return permission.replaceAll(".", "_");
}

/** Whoever may read servers, tools and prompts: any console permission (api.md rule 4). */
const SERVER_READERS = [permissions.manageServers, permissions.approveServers, permissions.useKillSwitch].map(
  spiceDbNameOf,
);
/** Whoever may read approvals: `manage_servers` or `approve_servers` (api.md rule 4). */
const APPROVAL_READERS = [permissions.manageServers, permissions.approveServers].map(spiceDbNameOf);
const MANAGERS = [spiceDbNameOf(permissions.manageServers)];
const KILL_SWITCH_USERS = [spiceDbNameOf(permissions.useKillSwitch)];
const AUDIT_READERS = [spiceDbNameOf(permissions.readAudit)];
const REIDENTIFIERS = [spiceDbNameOf(permissions.reidentifyAudit)];

/** An administrative action of a person or an agent. */
const ADMINISTRATOR = ["user", "service_account"] as const;
/** An administrative action, or the gateway itself (a check, the erasure of a user, FUN-89). */
const ADMINISTRATOR_OR_GATEWAY = ["user", "service_account", "system"] as const;
/** Usage by a person (pseudonymised) or an agent. */
const USER_OF_THE_GATEWAY = ["pseudonym", "service_account"] as const;
/** Only a real user: service accounts can neither request, approve nor reveal (api.md rule 8). */
const PERSON = ["user"] as const;
/** Only the gateway: closing, retention, erasure, purge and the license's background work (ADR 0003 §3.6, §5.3, §6; ADR 0032). */
const GATEWAY = ["system"] as const;

type ShortType = keyof typeof eventDataSchemas;

/** Actors and audience of every event type, keyed by the type without the prefix. */
const DEFINITIONS: Record<ShortType, Omit<EventDefinition, "data">> = {
  gateway_provisioned: { actors: ADMINISTRATOR, audience: MANAGERS },
  server_registered: { actors: ADMINISTRATOR, audience: SERVER_READERS },
  server_updated: { actors: ADMINISTRATOR, audience: SERVER_READERS },
  server_credentials_changed: { actors: ADMINISTRATOR, audience: SERVER_READERS },
  server_removed: { actors: ADMINISTRATOR, audience: SERVER_READERS },
  server_approved: { actors: ADMINISTRATOR, audience: APPROVAL_READERS },
  server_rejected: { actors: ADMINISTRATOR, audience: APPROVAL_READERS },
  server_blocked: { actors: ADMINISTRATOR, audience: SERVER_READERS },
  server_unblocked: { actors: ADMINISTRATOR, audience: SERVER_READERS },
  server_observe_mode_changed: { actors: ADMINISTRATOR, audience: SERVER_READERS },
  tool_definition_changed: { actors: ADMINISTRATOR_OR_GATEWAY, audience: SERVER_READERS },
  tool_approved: { actors: ADMINISTRATOR, audience: APPROVAL_READERS },
  tool_rejected: { actors: ADMINISTRATOR, audience: APPROVAL_READERS },
  prompt_definition_changed: { actors: ADMINISTRATOR_OR_GATEWAY, audience: SERVER_READERS },
  prompt_approved: { actors: ADMINISTRATOR, audience: APPROVAL_READERS },
  prompt_rejected: { actors: ADMINISTRATOR, audience: APPROVAL_READERS },
  virtual_server_created: { actors: ADMINISTRATOR, audience: MANAGERS },
  virtual_server_updated: { actors: ADMINISTRATOR, audience: MANAGERS },
  virtual_server_deleted: { actors: ADMINISTRATOR, audience: MANAGERS },
  permission_granted: { actors: ADMINISTRATOR, audience: MANAGERS },
  permission_revoked: { actors: ADMINISTRATOR_OR_GATEWAY, audience: MANAGERS },
  kill_switch_triggered: { actors: ADMINISTRATOR, audience: KILL_SWITCH_USERS },
  kill_switch_released: { actors: ADMINISTRATOR_OR_GATEWAY, audience: KILL_SWITCH_USERS },
  connection_created: { actors: USER_OF_THE_GATEWAY, audience: AUDIT_READERS },
  connection_revoked: { actors: [...USER_OF_THE_GATEWAY, "system"], audience: AUDIT_READERS },
  audit_records_exported: { actors: ADMINISTRATOR, audience: AUDIT_READERS },
  audit_records_expired: { actors: GATEWAY, audience: AUDIT_READERS },
  tenant_data_purged: { actors: GATEWAY, audience: AUDIT_READERS },
  person_erased: { actors: GATEWAY, audience: AUDIT_READERS },
  background_work_paused: { actors: GATEWAY, audience: MANAGERS },
  background_work_resumed: { actors: GATEWAY, audience: MANAGERS },
  reidentification_requested: { actors: PERSON, audience: REIDENTIFIERS },
  reidentification_approved: { actors: PERSON, audience: REIDENTIFIERS },
  reidentification_rejected: { actors: PERSON, audience: REIDENTIFIERS },
  reidentification_closed: { actors: GATEWAY, audience: REIDENTIFIERS },
  pseudonym_reidentified: { actors: PERSON, audience: REIDENTIFIERS },
  tool_called: { actors: USER_OF_THE_GATEWAY, audience: AUDIT_READERS },
  tool_denied: { actors: USER_OF_THE_GATEWAY, audience: AUDIT_READERS },
  prompt_retrieved: { actors: USER_OF_THE_GATEWAY, audience: AUDIT_READERS },
  prompt_denied: { actors: USER_OF_THE_GATEWAY, audience: AUDIT_READERS },
  resource_read: { actors: USER_OF_THE_GATEWAY, audience: AUDIT_READERS },
  resource_denied: { actors: USER_OF_THE_GATEWAY, audience: AUDIT_READERS },
  completion_requested: { actors: USER_OF_THE_GATEWAY, audience: AUDIT_READERS },
  completion_denied: { actors: USER_OF_THE_GATEWAY, audience: AUDIT_READERS },
};

/**
 * Every event type the gateway emits (ADR G-0014: `mcp_gateway.<snake_resource>_<past_tense>`),
 * with the zod schema of its `data`, who may be its actor (a pseudonym for
 * usage, the real actor for administrative actions) and who sees it in
 * realtime. Every state change of the gateway emits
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
