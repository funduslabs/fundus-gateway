import { z } from "zod";
import { auditExportFormats } from "../constants/auditExportFormats.ts";
import { auditRecordFilterQuerySchema } from "./auditRecordFilterQuerySchema.ts";

/**
 * Query parameters of `exportAuditRecords`: the format and the filters of
 * the list; the start of the range is required, so every export states the
 * range its event names.
 */
export const exportAuditRecordsQuerySchema = auditRecordFilterQuerySchema.extend({
  /** `json` (the records) or `ocsf` (OCSF API Activity events); one per line either way. */
  format: z.enum(auditExportFormats).default("json"),
  "filter[from]": auditRecordFilterQuerySchema.shape["filter[from]"].unwrap(),
});
