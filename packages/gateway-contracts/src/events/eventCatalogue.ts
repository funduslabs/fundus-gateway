import type { IEventCatalogue } from "../interfaces/IEventCatalogue.ts";
import type { IEventDefinition } from "../interfaces/IEventDefinition.ts";
import type { IGatewayEventType } from "../interfaces/IGatewayEventType.ts";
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
const DEFINITIONS: Record<IGatewayEventType, Omit<IEventDefinition, "data">> = {
  "gateway.gateway.provisioned": { actors: ADMINISTRATOR_OR_GATEWAY, audience: MANAGERS },
  "gateway.settings.changed": { actors: ADMINISTRATOR, audience: SETTINGS_READERS },
  "gateway.server.registered": { actors: ADMINISTRATOR, audience: SERVER_READERS },
  "gateway.server.updated": { actors: ADMINISTRATOR, audience: SERVER_READERS },
  "gateway.server.credentials_changed": { actors: ADMINISTRATOR, audience: SERVER_READERS },
  "gateway.server.removed": { actors: ADMINISTRATOR, audience: SERVER_READERS },
  "gateway.server.approved": { actors: ADMINISTRATOR, audience: APPROVAL_READERS },
  "gateway.server.rejected": { actors: ADMINISTRATOR, audience: APPROVAL_READERS },
  "gateway.server.blocked": { actors: ADMINISTRATOR, audience: SERVER_READERS },
  "gateway.server.unblocked": { actors: ADMINISTRATOR, audience: SERVER_READERS },
  "gateway.server.observe_mode_changed": { actors: ADMINISTRATOR, audience: SERVER_READERS },
  "gateway.tool.definition_changed": { actors: ADMINISTRATOR_OR_GATEWAY, audience: SERVER_READERS },
  "gateway.tool.approved": { actors: ADMINISTRATOR, audience: APPROVAL_READERS },
  "gateway.tool.rejected": { actors: ADMINISTRATOR, audience: APPROVAL_READERS },
  "gateway.prompt.definition_changed": { actors: ADMINISTRATOR_OR_GATEWAY, audience: SERVER_READERS },
  "gateway.prompt.approved": { actors: ADMINISTRATOR, audience: APPROVAL_READERS },
  "gateway.prompt.rejected": { actors: ADMINISTRATOR, audience: APPROVAL_READERS },
  "gateway.virtual_server.created": { actors: ADMINISTRATOR, audience: MANAGERS },
  "gateway.virtual_server.updated": { actors: ADMINISTRATOR, audience: MANAGERS },
  "gateway.virtual_server.deleted": { actors: ADMINISTRATOR, audience: MANAGERS },
  "gateway.permission.granted": { actors: ADMINISTRATOR, audience: MANAGERS },
  "gateway.permission.revoked": { actors: ADMINISTRATOR_OR_GATEWAY, audience: MANAGERS },
  "gateway.kill_switch.triggered": { actors: ADMINISTRATOR, audience: KILL_SWITCH_USERS },
  "gateway.kill_switch.released": { actors: ADMINISTRATOR_OR_GATEWAY, audience: KILL_SWITCH_USERS },
  "gateway.connection.created": { actors: USER_OF_THE_GATEWAY, audience: AUDIT_READERS },
  "gateway.connection.revoked": { actors: [...USER_OF_THE_GATEWAY, "system"], audience: AUDIT_READERS },
  "gateway.audit_records.exported": { actors: ADMINISTRATOR, audience: AUDIT_READERS },
  "gateway.audit_records.expired": { actors: GATEWAY, audience: AUDIT_READERS },
  "gateway.tenant_data.purged": { actors: GATEWAY, audience: AUDIT_READERS },
  "gateway.person.erased": { actors: GATEWAY, audience: AUDIT_READERS },
  "gateway.reidentification.requested": { actors: PERSON, audience: REIDENTIFIERS },
  "gateway.reidentification.approved": { actors: PERSON, audience: REIDENTIFIERS },
  "gateway.reidentification.rejected": { actors: PERSON, audience: REIDENTIFIERS },
  "gateway.reidentification.closed": { actors: GATEWAY, audience: REIDENTIFIERS },
  "gateway.pseudonym.reidentified": { actors: PERSON, audience: REIDENTIFIERS },
  "gateway.tour.started": { actors: GATEWAY, audience: NOBODY },
  "gateway.tour.step_reached": { actors: GATEWAY, audience: NOBODY },
  "gateway.tour.tool_called": { actors: GATEWAY, audience: NOBODY },
  "gateway.tour.left": { actors: GATEWAY, audience: NOBODY },
  "gateway.tour.finished": { actors: GATEWAY, audience: NOBODY },
};

/**
 * The entry of `type`: the zod schema of its `data`, with its actors and audience.
 *
 * @param type - The event type whose schema and definition the entry joins.
 * @returns The catalogue entry of `type`.
 */
function entryOf<TType extends IGatewayEventType>(
  type: TType,
): IEventDefinition<(typeof EVENT_DATA_SCHEMAS)[TType]> {
  return { data: EVENT_DATA_SCHEMAS[type], ...DEFINITIONS[type] };
}

/**
 * Every event type the gateway emits (`gateway.<resource>.<event>`),
 * with the zod schema of its `data`, who may be its actor (a pseudonym for
 * usage, the real actor for administrative actions) and who sees it in
 * realtime. Every state change of the gateway emits
 * exactly one of them. Adding a type is a minor change of
 * this package; removing one or narrowing its `data` is a major one.
 */
export const eventCatalogue: IEventCatalogue = {
  "gateway.gateway.provisioned": entryOf("gateway.gateway.provisioned"),
  "gateway.settings.changed": entryOf("gateway.settings.changed"),
  "gateway.server.registered": entryOf("gateway.server.registered"),
  "gateway.server.updated": entryOf("gateway.server.updated"),
  "gateway.server.credentials_changed": entryOf("gateway.server.credentials_changed"),
  "gateway.server.removed": entryOf("gateway.server.removed"),
  "gateway.server.approved": entryOf("gateway.server.approved"),
  "gateway.server.rejected": entryOf("gateway.server.rejected"),
  "gateway.server.blocked": entryOf("gateway.server.blocked"),
  "gateway.server.unblocked": entryOf("gateway.server.unblocked"),
  "gateway.server.observe_mode_changed": entryOf("gateway.server.observe_mode_changed"),
  "gateway.tool.definition_changed": entryOf("gateway.tool.definition_changed"),
  "gateway.tool.approved": entryOf("gateway.tool.approved"),
  "gateway.tool.rejected": entryOf("gateway.tool.rejected"),
  "gateway.prompt.definition_changed": entryOf("gateway.prompt.definition_changed"),
  "gateway.prompt.approved": entryOf("gateway.prompt.approved"),
  "gateway.prompt.rejected": entryOf("gateway.prompt.rejected"),
  "gateway.virtual_server.created": entryOf("gateway.virtual_server.created"),
  "gateway.virtual_server.updated": entryOf("gateway.virtual_server.updated"),
  "gateway.virtual_server.deleted": entryOf("gateway.virtual_server.deleted"),
  "gateway.permission.granted": entryOf("gateway.permission.granted"),
  "gateway.permission.revoked": entryOf("gateway.permission.revoked"),
  "gateway.kill_switch.triggered": entryOf("gateway.kill_switch.triggered"),
  "gateway.kill_switch.released": entryOf("gateway.kill_switch.released"),
  "gateway.connection.created": entryOf("gateway.connection.created"),
  "gateway.connection.revoked": entryOf("gateway.connection.revoked"),
  "gateway.audit_records.exported": entryOf("gateway.audit_records.exported"),
  "gateway.audit_records.expired": entryOf("gateway.audit_records.expired"),
  "gateway.tenant_data.purged": entryOf("gateway.tenant_data.purged"),
  "gateway.person.erased": entryOf("gateway.person.erased"),
  "gateway.reidentification.requested": entryOf("gateway.reidentification.requested"),
  "gateway.reidentification.approved": entryOf("gateway.reidentification.approved"),
  "gateway.reidentification.rejected": entryOf("gateway.reidentification.rejected"),
  "gateway.reidentification.closed": entryOf("gateway.reidentification.closed"),
  "gateway.pseudonym.reidentified": entryOf("gateway.pseudonym.reidentified"),
  "gateway.tour.started": entryOf("gateway.tour.started"),
  "gateway.tour.step_reached": entryOf("gateway.tour.step_reached"),
  "gateway.tour.tool_called": entryOf("gateway.tour.tool_called"),
  "gateway.tour.left": entryOf("gateway.tour.left"),
  "gateway.tour.finished": entryOf("gateway.tour.finished"),
};
