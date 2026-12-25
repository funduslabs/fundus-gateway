import type { auditRecordsExpiredDataSchema } from "../schemas/auditRecordsExpiredDataSchema.ts";
import type { auditRecordsExportedDataSchema } from "../schemas/auditRecordsExportedDataSchema.ts";
import type { gatewayProvisionedDataSchema } from "../schemas/gatewayProvisionedDataSchema.ts";
import type { killSwitchDataSchema } from "../schemas/killSwitchDataSchema.ts";
import type { permissionDataSchema } from "../schemas/permissionDataSchema.ts";
import type { personErasedDataSchema } from "../schemas/personErasedDataSchema.ts";
import type { promptDecidedDataSchema } from "../schemas/promptDecidedDataSchema.ts";
import type { promptDefinitionChangedDataSchema } from "../schemas/promptDefinitionChangedDataSchema.ts";
import type { pseudonymReidentifiedDataSchema } from "../schemas/pseudonymReidentifiedDataSchema.ts";
import type { reidentificationClosedDataSchema } from "../schemas/reidentificationClosedDataSchema.ts";
import type { reidentificationDataSchema } from "../schemas/reidentificationDataSchema.ts";
import type { serverApprovedDataSchema } from "../schemas/serverApprovedDataSchema.ts";
import type { serverCredentialsChangedDataSchema } from "../schemas/serverCredentialsChangedDataSchema.ts";
import type { serverDataSchema } from "../schemas/serverDataSchema.ts";
import type { serverObserveModeChangedDataSchema } from "../schemas/serverObserveModeChangedDataSchema.ts";
import type { serverRejectedDataSchema } from "../schemas/serverRejectedDataSchema.ts";
import type { serverUpdatedDataSchema } from "../schemas/serverUpdatedDataSchema.ts";
import type { settingsChangedDataSchema } from "../schemas/settingsChangedDataSchema.ts";
import type { tenantDataPurgedDataSchema } from "../schemas/tenantDataPurgedDataSchema.ts";
import type { toolDecidedDataSchema } from "../schemas/toolDecidedDataSchema.ts";
import type { toolDefinitionChangedDataSchema } from "../schemas/toolDefinitionChangedDataSchema.ts";
import type { tourDataSchema } from "../schemas/tourDataSchema.ts";
import type { tourStartedDataSchema } from "../schemas/tourStartedDataSchema.ts";
import type { virtualServerDataSchema } from "../schemas/virtualServerDataSchema.ts";
import type { virtualServerUpdatedDataSchema } from "../schemas/virtualServerUpdatedDataSchema.ts";

/** The type of {@link EVENT_DATA_SCHEMAS}: the zod schema of `data` of every event type, keyed by the type. */
export interface IEventDataSchemas {
  /** The tenant's gateway was provisioned. */
  readonly "mcp-gateway.gateway.provisioned": typeof gatewayProvisionedDataSchema;
  /** A gateway setting of the tenant was changed. */
  readonly "mcp-gateway.settings.changed": typeof settingsChangedDataSchema;
  /** A server was registered. */
  readonly "mcp-gateway.server.registered": typeof serverDataSchema;
  /** A server was changed. */
  readonly "mcp-gateway.server.updated": typeof serverUpdatedDataSchema;
  /** The credentials of a server were changed. */
  readonly "mcp-gateway.server.credentials_changed": typeof serverCredentialsChangedDataSchema;
  /** A server was removed. */
  readonly "mcp-gateway.server.removed": typeof serverDataSchema;
  /** A server was approved. */
  readonly "mcp-gateway.server.approved": typeof serverApprovedDataSchema;
  /** A server was rejected. */
  readonly "mcp-gateway.server.rejected": typeof serverRejectedDataSchema;
  /** A server was blocked. */
  readonly "mcp-gateway.server.blocked": typeof serverDataSchema;
  /** A server was unblocked. */
  readonly "mcp-gateway.server.unblocked": typeof serverDataSchema;
  /** The observe mode of a server was changed. */
  readonly "mcp-gateway.server.observe_mode_changed": typeof serverObserveModeChangedDataSchema;
  /** The definition of a tool changed. */
  readonly "mcp-gateway.tool.definition_changed": typeof toolDefinitionChangedDataSchema;
  /** The definition of a tool was approved. */
  readonly "mcp-gateway.tool.approved": typeof toolDecidedDataSchema;
  /** The definition of a tool was rejected. */
  readonly "mcp-gateway.tool.rejected": typeof toolDecidedDataSchema;
  /** The definition of a prompt changed. */
  readonly "mcp-gateway.prompt.definition_changed": typeof promptDefinitionChangedDataSchema;
  /** The definition of a prompt was approved. */
  readonly "mcp-gateway.prompt.approved": typeof promptDecidedDataSchema;
  /** The definition of a prompt was rejected. */
  readonly "mcp-gateway.prompt.rejected": typeof promptDecidedDataSchema;
  /** A virtual server was created. */
  readonly "mcp-gateway.virtual_server.created": typeof virtualServerDataSchema;
  /** A virtual server was changed. */
  readonly "mcp-gateway.virtual_server.updated": typeof virtualServerUpdatedDataSchema;
  /** A virtual server was deleted. */
  readonly "mcp-gateway.virtual_server.deleted": typeof virtualServerDataSchema;
  /** A permission was granted. */
  readonly "mcp-gateway.permission.granted": typeof permissionDataSchema;
  /** A permission was revoked. */
  readonly "mcp-gateway.permission.revoked": typeof permissionDataSchema;
  /** A kill switch was triggered. */
  readonly "mcp-gateway.kill_switch.triggered": typeof killSwitchDataSchema;
  /** A kill switch was released. */
  readonly "mcp-gateway.kill_switch.released": typeof killSwitchDataSchema;
  /** A person connected their account. */
  readonly "mcp-gateway.connection.created": typeof serverDataSchema;
  /** A person's connection was revoked. */
  readonly "mcp-gateway.connection.revoked": typeof serverDataSchema;
  /** Audit records were exported. */
  readonly "mcp-gateway.audit_records.exported": typeof auditRecordsExportedDataSchema;
  /** Audit records expired. */
  readonly "mcp-gateway.audit_records.expired": typeof auditRecordsExpiredDataSchema;
  /** The tenant's data was purged. */
  readonly "mcp-gateway.tenant_data.purged": typeof tenantDataPurgedDataSchema;
  /** A person deleted in the platform was erased. */
  readonly "mcp-gateway.person.erased": typeof personErasedDataSchema;
  /** A re-identification was requested. */
  readonly "mcp-gateway.reidentification.requested": typeof reidentificationDataSchema;
  /** A re-identification was approved. */
  readonly "mcp-gateway.reidentification.approved": typeof reidentificationDataSchema;
  /** A re-identification was rejected. */
  readonly "mcp-gateway.reidentification.rejected": typeof reidentificationDataSchema;
  /** A re-identification was closed. */
  readonly "mcp-gateway.reidentification.closed": typeof reidentificationClosedDataSchema;
  /** A pseudonym was revealed. */
  readonly "mcp-gateway.pseudonym.reidentified": typeof pseudonymReidentifiedDataSchema;
  /** A person started the guided tour, or continued it. */
  readonly "mcp-gateway.tour.started": typeof tourStartedDataSchema;
  /** A person got to a further step of the guided tour. */
  readonly "mcp-gateway.tour.step_reached": typeof tourDataSchema;
  /** A person made their own tool call in the guided tour. */
  readonly "mcp-gateway.tour.tool_called": typeof tourDataSchema;
  /** A person left the guided tour before its end. */
  readonly "mcp-gateway.tour.left": typeof tourDataSchema;
  /** A person finished the guided tour. */
  readonly "mcp-gateway.tour.finished": typeof tourDataSchema;
}
