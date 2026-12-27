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
  "gateway.gateway.provisioned": gatewayProvisionedDataSchema,
  "gateway.settings.changed": settingsChangedDataSchema,
  "gateway.server.registered": serverDataSchema,
  "gateway.server.updated": serverUpdatedDataSchema,
  "gateway.server.credentials_changed": serverCredentialsChangedDataSchema,
  "gateway.server.removed": serverDataSchema,
  "gateway.server.approved": serverApprovedDataSchema,
  "gateway.server.rejected": serverRejectedDataSchema,
  "gateway.server.blocked": serverDataSchema,
  "gateway.server.unblocked": serverDataSchema,
  "gateway.server.observe_mode_changed": serverObserveModeChangedDataSchema,
  "gateway.tool.definition_changed": toolDefinitionChangedDataSchema,
  "gateway.tool.approved": toolDecidedDataSchema,
  "gateway.tool.rejected": toolDecidedDataSchema,
  "gateway.prompt.definition_changed": promptDefinitionChangedDataSchema,
  "gateway.prompt.approved": promptDecidedDataSchema,
  "gateway.prompt.rejected": promptDecidedDataSchema,
  "gateway.virtual_server.created": virtualServerDataSchema,
  "gateway.virtual_server.updated": virtualServerUpdatedDataSchema,
  "gateway.virtual_server.deleted": virtualServerDataSchema,
  "gateway.permission.granted": permissionDataSchema,
  "gateway.permission.revoked": permissionDataSchema,
  "gateway.kill_switch.triggered": killSwitchDataSchema,
  "gateway.kill_switch.released": killSwitchDataSchema,
  "gateway.connection.created": serverDataSchema,
  "gateway.connection.revoked": serverDataSchema,
  "gateway.audit_records.exported": auditRecordsExportedDataSchema,
  "gateway.audit_records.expired": auditRecordsExpiredDataSchema,
  "gateway.tenant_data.purged": tenantDataPurgedDataSchema,
  "gateway.person.erased": personErasedDataSchema,
  "gateway.reidentification.requested": reidentificationDataSchema,
  "gateway.reidentification.approved": reidentificationDataSchema,
  "gateway.reidentification.rejected": reidentificationDataSchema,
  "gateway.reidentification.closed": reidentificationClosedDataSchema,
  "gateway.pseudonym.reidentified": pseudonymReidentifiedDataSchema,
  "gateway.tour.started": tourStartedDataSchema,
  "gateway.tour.step_reached": tourDataSchema,
  "gateway.tour.tool_called": tourDataSchema,
  "gateway.tour.left": tourDataSchema,
  "gateway.tour.finished": tourDataSchema,
};
