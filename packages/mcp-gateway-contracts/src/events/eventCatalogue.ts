import type { EventDefinition } from "../interfaces/EventDefinition.ts";
import { permissions } from "../permissions.ts";
import { spiceDbPermissionNameOf } from "../spiceDbPermissionNameOf.ts";
import { eventDataSchemas } from "./eventDataSchemas.ts";

/** Whoever may read servers, tools and prompts: any console permission (api.md rule 4). */
const SERVER_READERS = [permissions.manageServers, permissions.approveServers, permissions.useKillSwitch].map(
  spiceDbPermissionNameOf,
);
/** Whoever may read approvals: `manage_servers` or `approve_servers` (api.md rule 4). */
const APPROVAL_READERS = [permissions.manageServers, permissions.approveServers].map(spiceDbPermissionNameOf);
const MANAGERS = [spiceDbPermissionNameOf(permissions.manageServers)];
const KILL_SWITCH_USERS = [spiceDbPermissionNameOf(permissions.useKillSwitch)];
const AUDIT_READERS = [spiceDbPermissionNameOf(permissions.readAudit)];
const REIDENTIFIERS = [spiceDbPermissionNameOf(permissions.reidentifyAudit)];

/** An administrative action of a person or an agent. */
const ADMINISTRATOR = ["user", "service_account"] as const;
/** An administrative action, or the gateway itself (a check, the erasure of a user, FUN-89). */
const ADMINISTRATOR_OR_GATEWAY = ["user", "service_account", "system"] as const;
/** Usage by a person (pseudonymised) or an agent. */
const USER_OF_THE_GATEWAY = ["pseudonym", "service_account"] as const;
/** Only a real user: service accounts can neither request, approve nor reveal (api.md rule 8). */
const PERSON = ["user"] as const;
/** Only the gateway: closing, retention, erasure, purge and the license's background work. */
const GATEWAY = ["system"] as const;

type EventType = keyof typeof eventDataSchemas;

/** Actors and audience of every event type. */
const DEFINITIONS: Record<EventType, Omit<EventDefinition, "data">> = {
  "mcp-gateway.gateway.provisioned": { actors: ADMINISTRATOR, audience: MANAGERS },
  "mcp-gateway.server.registered": { actors: ADMINISTRATOR, audience: SERVER_READERS },
  "mcp-gateway.server.updated": { actors: ADMINISTRATOR, audience: SERVER_READERS },
  "mcp-gateway.server.credentials_changed": { actors: ADMINISTRATOR, audience: SERVER_READERS },
  "mcp-gateway.server.removed": { actors: ADMINISTRATOR, audience: SERVER_READERS },
  "mcp-gateway.server.approved": { actors: ADMINISTRATOR, audience: APPROVAL_READERS },
  "mcp-gateway.server.rejected": { actors: ADMINISTRATOR, audience: APPROVAL_READERS },
  "mcp-gateway.server.blocked": { actors: ADMINISTRATOR, audience: SERVER_READERS },
  "mcp-gateway.server.unblocked": { actors: ADMINISTRATOR, audience: SERVER_READERS },
  "mcp-gateway.server.observe_mode_changed": { actors: ADMINISTRATOR, audience: SERVER_READERS },
  "mcp-gateway.tool.definition_changed": { actors: ADMINISTRATOR_OR_GATEWAY, audience: SERVER_READERS },
  "mcp-gateway.tool.approved": { actors: ADMINISTRATOR, audience: APPROVAL_READERS },
  "mcp-gateway.tool.rejected": { actors: ADMINISTRATOR, audience: APPROVAL_READERS },
  "mcp-gateway.prompt.definition_changed": { actors: ADMINISTRATOR_OR_GATEWAY, audience: SERVER_READERS },
  "mcp-gateway.prompt.approved": { actors: ADMINISTRATOR, audience: APPROVAL_READERS },
  "mcp-gateway.prompt.rejected": { actors: ADMINISTRATOR, audience: APPROVAL_READERS },
  "mcp-gateway.virtual_server.created": { actors: ADMINISTRATOR, audience: MANAGERS },
  "mcp-gateway.virtual_server.updated": { actors: ADMINISTRATOR, audience: MANAGERS },
  "mcp-gateway.virtual_server.deleted": { actors: ADMINISTRATOR, audience: MANAGERS },
  "mcp-gateway.permission.granted": { actors: ADMINISTRATOR, audience: MANAGERS },
  "mcp-gateway.permission.revoked": { actors: ADMINISTRATOR_OR_GATEWAY, audience: MANAGERS },
  "mcp-gateway.kill_switch.triggered": { actors: ADMINISTRATOR, audience: KILL_SWITCH_USERS },
  "mcp-gateway.kill_switch.released": { actors: ADMINISTRATOR_OR_GATEWAY, audience: KILL_SWITCH_USERS },
  "mcp-gateway.connection.created": { actors: USER_OF_THE_GATEWAY, audience: AUDIT_READERS },
  "mcp-gateway.connection.revoked": { actors: [...USER_OF_THE_GATEWAY, "system"], audience: AUDIT_READERS },
  "mcp-gateway.audit_records.exported": { actors: ADMINISTRATOR, audience: AUDIT_READERS },
  "mcp-gateway.audit_records.expired": { actors: GATEWAY, audience: AUDIT_READERS },
  "mcp-gateway.tenant_data.purged": { actors: GATEWAY, audience: AUDIT_READERS },
  "mcp-gateway.person.erased": { actors: GATEWAY, audience: AUDIT_READERS },
  "mcp-gateway.background_work.paused": { actors: GATEWAY, audience: MANAGERS },
  "mcp-gateway.background_work.resumed": { actors: GATEWAY, audience: MANAGERS },
  "mcp-gateway.reidentification.requested": { actors: PERSON, audience: REIDENTIFIERS },
  "mcp-gateway.reidentification.approved": { actors: PERSON, audience: REIDENTIFIERS },
  "mcp-gateway.reidentification.rejected": { actors: PERSON, audience: REIDENTIFIERS },
  "mcp-gateway.reidentification.closed": { actors: GATEWAY, audience: REIDENTIFIERS },
  "mcp-gateway.pseudonym.reidentified": { actors: PERSON, audience: REIDENTIFIERS },
};

/**
 * Every event type the gateway emits (`mcp-gateway.<resource>.<event>`),
 * with the zod schema of its `data`, who may be its actor (a pseudonym for
 * usage, the real actor for administrative actions) and who sees it in
 * realtime. Every state change of the gateway emits
 * exactly one of them. Adding a type is a minor change of
 * this package; removing one or narrowing its `data` is a major one.
 */
export const eventCatalogue = Object.fromEntries(
  Object.entries(eventDataSchemas).map(([type, data]) => [type, { data, ...DEFINITIONS[type as EventType] }]),
) as { [TType in EventType]: EventDefinition<(typeof eventDataSchemas)[TType]> };
