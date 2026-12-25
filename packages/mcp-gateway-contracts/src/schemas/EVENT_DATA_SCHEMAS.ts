import type { IEventDataSchemas } from "../interfaces/IEventDataSchemas.ts";
import { auditRecordsExpiredDataSchema } from "./auditRecordsExpiredDataSchema.ts";
import { auditRecordsExportedDataSchema } from "./auditRecordsExportedDataSchema.ts";
import { gatewayProvisionedDataSchema } from "./gatewayProvisionedDataSchema.ts";
import { killSwitchDataSchema } from "./killSwitchDataSchema.ts";
import { permissionDataSchema } from "./permissionDataSchema.ts";
import { personErasedDataSchema } from "./personErasedDataSchema.ts";
import { promptDecidedDataSchema } from "./promptDecidedDataSchema.ts";
import { promptDefinitionChangedDataSchema } from "./promptDefinitionChangedDataSchema.ts";
import { pseudonymReidentifiedDataSchema } from "./pseudonymReidentifiedDataSchema.ts";
import { reidentificationClosedDataSchema } from "./reidentificationClosedDataSchema.ts";
import { reidentificationDataSchema } from "./reidentificationDataSchema.ts";
import { serverApprovedDataSchema } from "./serverApprovedDataSchema.ts";
import { serverCredentialsChangedDataSchema } from "./serverCredentialsChangedDataSchema.ts";
import { serverDataSchema } from "./serverDataSchema.ts";
import { serverObserveModeChangedDataSchema } from "./serverObserveModeChangedDataSchema.ts";
import { serverRejectedDataSchema } from "./serverRejectedDataSchema.ts";
import { serverUpdatedDataSchema } from "./serverUpdatedDataSchema.ts";
import { settingsChangedDataSchema } from "./settingsChangedDataSchema.ts";
import { tenantDataPurgedDataSchema } from "./tenantDataPurgedDataSchema.ts";
import { toolDecidedDataSchema } from "./toolDecidedDataSchema.ts";
import { toolDefinitionChangedDataSchema } from "./toolDefinitionChangedDataSchema.ts";
import { tourDataSchema } from "./tourDataSchema.ts";
import { tourStartedDataSchema } from "./tourStartedDataSchema.ts";
import { virtualServerDataSchema } from "./virtualServerDataSchema.ts";
import { virtualServerUpdatedDataSchema } from "./virtualServerUpdatedDataSchema.ts";

/**
 * `data` schema of every event type, keyed by the type. `data` carries ids,
 * never names, email addresses or free text: every string is an id, a value
 * of an enumeration, a time, a hash or an attribute name, and every object
 * is strict, so a field that is not listed is rejected.
 */
export const EVENT_DATA_SCHEMAS: IEventDataSchemas = {
  "mcp-gateway.gateway.provisioned": gatewayProvisionedDataSchema,
  "mcp-gateway.settings.changed": settingsChangedDataSchema,
  "mcp-gateway.server.registered": serverDataSchema,
  "mcp-gateway.server.updated": serverUpdatedDataSchema,
  "mcp-gateway.server.credentials_changed": serverCredentialsChangedDataSchema,
  "mcp-gateway.server.removed": serverDataSchema,
  "mcp-gateway.server.approved": serverApprovedDataSchema,
  "mcp-gateway.server.rejected": serverRejectedDataSchema,
  "mcp-gateway.server.blocked": serverDataSchema,
  "mcp-gateway.server.unblocked": serverDataSchema,
  "mcp-gateway.server.observe_mode_changed": serverObserveModeChangedDataSchema,
  "mcp-gateway.tool.definition_changed": toolDefinitionChangedDataSchema,
  "mcp-gateway.tool.approved": toolDecidedDataSchema,
  "mcp-gateway.tool.rejected": toolDecidedDataSchema,
  "mcp-gateway.prompt.definition_changed": promptDefinitionChangedDataSchema,
  "mcp-gateway.prompt.approved": promptDecidedDataSchema,
  "mcp-gateway.prompt.rejected": promptDecidedDataSchema,
  "mcp-gateway.virtual_server.created": virtualServerDataSchema,
  "mcp-gateway.virtual_server.updated": virtualServerUpdatedDataSchema,
  "mcp-gateway.virtual_server.deleted": virtualServerDataSchema,
  "mcp-gateway.permission.granted": permissionDataSchema,
  "mcp-gateway.permission.revoked": permissionDataSchema,
  "mcp-gateway.kill_switch.triggered": killSwitchDataSchema,
  "mcp-gateway.kill_switch.released": killSwitchDataSchema,
  "mcp-gateway.connection.created": serverDataSchema,
  "mcp-gateway.connection.revoked": serverDataSchema,
  "mcp-gateway.audit_records.exported": auditRecordsExportedDataSchema,
  "mcp-gateway.audit_records.expired": auditRecordsExpiredDataSchema,
  "mcp-gateway.tenant_data.purged": tenantDataPurgedDataSchema,
  "mcp-gateway.person.erased": personErasedDataSchema,
  "mcp-gateway.reidentification.requested": reidentificationDataSchema,
  "mcp-gateway.reidentification.approved": reidentificationDataSchema,
  "mcp-gateway.reidentification.rejected": reidentificationDataSchema,
  "mcp-gateway.reidentification.closed": reidentificationClosedDataSchema,
  "mcp-gateway.pseudonym.reidentified": pseudonymReidentifiedDataSchema,
  "mcp-gateway.tour.started": tourStartedDataSchema,
  "mcp-gateway.tour.step_reached": tourDataSchema,
  "mcp-gateway.tour.tool_called": tourDataSchema,
  "mcp-gateway.tour.left": tourDataSchema,
  "mcp-gateway.tour.finished": tourDataSchema,
};
