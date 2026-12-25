import type { IEventCatalogue } from "../interfaces/IEventCatalogue.ts";
import type { IEventDefinition } from "../interfaces/IEventDefinition.ts";
import type { IMcpGatewayEventType } from "../interfaces/IMcpGatewayEventType.ts";
import { PERMISSIONS } from "../constants/PERMISSIONS.ts";
import { spiceDbPermissionNameOf } from "../services/spiceDbPermissionNameOf.ts";
import { EVENT_DATA_SCHEMAS } from "../schemas/EVENT_DATA_SCHEMAS.ts";

/** Whoever may read servers, tools and prompts: any console permission (api.md rule 4). */
const SERVER_READERS = [PERMISSIONS.manageServers, PERMISSIONS.approveServers, PERMISSIONS.useKillSwitch].map(
  spiceDbPermissionNameOf,
);
/** Whoever may read approvals: `manage_servers` or `approve_servers` (api.md rule 4). */
const APPROVAL_READERS = [PERMISSIONS.manageServers, PERMISSIONS.approveServers].map(spiceDbPermissionNameOf);
const MANAGERS = [spiceDbPermissionNameOf(PERMISSIONS.manageServers)];
const KILL_SWITCH_USERS = [spiceDbPermissionNameOf(PERMISSIONS.useKillSwitch)];
const AUDIT_READERS = [spiceDbPermissionNameOf(PERMISSIONS.readAudit)];
/** Whoever may read the settings and their changes: `manage_settings` or `read_audit` (api.md rule 4). */
const SETTINGS_READERS = [PERMISSIONS.manageSettings, PERMISSIONS.readAudit].map(spiceDbPermissionNameOf);
const REIDENTIFIERS = [spiceDbPermissionNameOf(PERMISSIONS.reidentifyAudit)];
/** Nobody in realtime: how somebody takes the guided tour is no business of their colleagues. */
const NOBODY = [] as const;

/** An administrative action of a person or an agent. */
const ADMINISTRATOR = ["user", "service_account"] as const;
/** An administrative action, or the gateway itself (a check, the erasure of a user, provisioning on enabling, FUN-89). */
const ADMINISTRATOR_OR_GATEWAY = ["user", "service_account", "system"] as const;
/** Usage by a person (pseudonymised) or an agent. */
const USER_OF_THE_GATEWAY = ["pseudonym", "service_account"] as const;
/** Only a real user: service accounts can neither request, approve nor reveal (api.md rule 8). */
const PERSON = ["user"] as const;
/** Only the gateway: closing, retention, erasure and purge, and the guided tour, so that its events name nobody. */
const GATEWAY = ["system"] as const;

/** Actors and audience of every event type. */
const DEFINITIONS: Record<IMcpGatewayEventType, Omit<IEventDefinition, "data">> = {
  "mcp-gateway.gateway.provisioned": { actors: ADMINISTRATOR_OR_GATEWAY, audience: MANAGERS },
  "mcp-gateway.settings.changed": { actors: ADMINISTRATOR, audience: SETTINGS_READERS },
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
  "mcp-gateway.reidentification.requested": { actors: PERSON, audience: REIDENTIFIERS },
  "mcp-gateway.reidentification.approved": { actors: PERSON, audience: REIDENTIFIERS },
  "mcp-gateway.reidentification.rejected": { actors: PERSON, audience: REIDENTIFIERS },
  "mcp-gateway.reidentification.closed": { actors: GATEWAY, audience: REIDENTIFIERS },
  "mcp-gateway.pseudonym.reidentified": { actors: PERSON, audience: REIDENTIFIERS },
  "mcp-gateway.tour.started": { actors: GATEWAY, audience: NOBODY },
  "mcp-gateway.tour.step_reached": { actors: GATEWAY, audience: NOBODY },
  "mcp-gateway.tour.tool_called": { actors: GATEWAY, audience: NOBODY },
  "mcp-gateway.tour.left": { actors: GATEWAY, audience: NOBODY },
  "mcp-gateway.tour.finished": { actors: GATEWAY, audience: NOBODY },
};

/**
 * The entry of `type`: the zod schema of its `data`, with its actors and audience.
 *
 * @param type - The event type whose schema and definition the entry joins.
 * @returns The catalogue entry of `type`.
 */
function entryOf<TType extends IMcpGatewayEventType>(
  type: TType,
): IEventDefinition<(typeof EVENT_DATA_SCHEMAS)[TType]> {
  return { data: EVENT_DATA_SCHEMAS[type], ...DEFINITIONS[type] };
}

/**
 * Every event type the gateway emits (`mcp-gateway.<resource>.<event>`),
 * with the zod schema of its `data`, who may be its actor (a pseudonym for
 * usage, the real actor for administrative actions) and who sees it in
 * realtime. Every state change of the gateway emits
 * exactly one of them. Adding a type is a minor change of
 * this package; removing one or narrowing its `data` is a major one.
 */
export const eventCatalogue: IEventCatalogue = {
  "mcp-gateway.gateway.provisioned": entryOf("mcp-gateway.gateway.provisioned"),
  "mcp-gateway.settings.changed": entryOf("mcp-gateway.settings.changed"),
  "mcp-gateway.server.registered": entryOf("mcp-gateway.server.registered"),
  "mcp-gateway.server.updated": entryOf("mcp-gateway.server.updated"),
  "mcp-gateway.server.credentials_changed": entryOf("mcp-gateway.server.credentials_changed"),
  "mcp-gateway.server.removed": entryOf("mcp-gateway.server.removed"),
  "mcp-gateway.server.approved": entryOf("mcp-gateway.server.approved"),
  "mcp-gateway.server.rejected": entryOf("mcp-gateway.server.rejected"),
  "mcp-gateway.server.blocked": entryOf("mcp-gateway.server.blocked"),
  "mcp-gateway.server.unblocked": entryOf("mcp-gateway.server.unblocked"),
  "mcp-gateway.server.observe_mode_changed": entryOf("mcp-gateway.server.observe_mode_changed"),
  "mcp-gateway.tool.definition_changed": entryOf("mcp-gateway.tool.definition_changed"),
  "mcp-gateway.tool.approved": entryOf("mcp-gateway.tool.approved"),
  "mcp-gateway.tool.rejected": entryOf("mcp-gateway.tool.rejected"),
  "mcp-gateway.prompt.definition_changed": entryOf("mcp-gateway.prompt.definition_changed"),
  "mcp-gateway.prompt.approved": entryOf("mcp-gateway.prompt.approved"),
  "mcp-gateway.prompt.rejected": entryOf("mcp-gateway.prompt.rejected"),
  "mcp-gateway.virtual_server.created": entryOf("mcp-gateway.virtual_server.created"),
  "mcp-gateway.virtual_server.updated": entryOf("mcp-gateway.virtual_server.updated"),
  "mcp-gateway.virtual_server.deleted": entryOf("mcp-gateway.virtual_server.deleted"),
  "mcp-gateway.permission.granted": entryOf("mcp-gateway.permission.granted"),
  "mcp-gateway.permission.revoked": entryOf("mcp-gateway.permission.revoked"),
  "mcp-gateway.kill_switch.triggered": entryOf("mcp-gateway.kill_switch.triggered"),
  "mcp-gateway.kill_switch.released": entryOf("mcp-gateway.kill_switch.released"),
  "mcp-gateway.connection.created": entryOf("mcp-gateway.connection.created"),
  "mcp-gateway.connection.revoked": entryOf("mcp-gateway.connection.revoked"),
  "mcp-gateway.audit_records.exported": entryOf("mcp-gateway.audit_records.exported"),
  "mcp-gateway.audit_records.expired": entryOf("mcp-gateway.audit_records.expired"),
  "mcp-gateway.tenant_data.purged": entryOf("mcp-gateway.tenant_data.purged"),
  "mcp-gateway.person.erased": entryOf("mcp-gateway.person.erased"),
  "mcp-gateway.reidentification.requested": entryOf("mcp-gateway.reidentification.requested"),
  "mcp-gateway.reidentification.approved": entryOf("mcp-gateway.reidentification.approved"),
  "mcp-gateway.reidentification.rejected": entryOf("mcp-gateway.reidentification.rejected"),
  "mcp-gateway.reidentification.closed": entryOf("mcp-gateway.reidentification.closed"),
  "mcp-gateway.pseudonym.reidentified": entryOf("mcp-gateway.pseudonym.reidentified"),
  "mcp-gateway.tour.started": entryOf("mcp-gateway.tour.started"),
  "mcp-gateway.tour.step_reached": entryOf("mcp-gateway.tour.step_reached"),
  "mcp-gateway.tour.tool_called": entryOf("mcp-gateway.tour.tool_called"),
  "mcp-gateway.tour.left": entryOf("mcp-gateway.tour.left"),
  "mcp-gateway.tour.finished": entryOf("mcp-gateway.tour.finished"),
};
