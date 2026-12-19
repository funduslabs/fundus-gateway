import { z } from "zod";
import { AUDIT_EXPORT_FORMATS } from "../constants/AUDIT_EXPORT_FORMATS.ts";
import { auditRecordFilterQuerySchema } from "./auditRecordFilterQuerySchema.ts";

/**
 * Query parameters of `exportAuditRecords`: the format and the filters of
 * the list; the start of the range is required, so every export states the
 * range its event names.
 */
export const exportAuditRecordsQuerySchema = auditRecordFilterQuerySchema.extend({
  /** `json` (the records) or `ocsf` (OCSF API Activity events); one per line either way. */
  format: z.enum(AUDIT_EXPORT_FORMATS).default("json"),
  "filter[from]": auditRecordFilterQuerySchema.shape["filter[from]"].unwrap(),
});
