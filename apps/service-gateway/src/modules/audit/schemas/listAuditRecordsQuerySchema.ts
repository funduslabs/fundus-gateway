import { z } from "zod";
import { auditRecordFilterQuerySchema } from "./auditRecordFilterQuerySchema.ts";

/** Query parameters of `listAuditRecords`. */
export const listAuditRecordsQuerySchema = auditRecordFilterQuerySchema.extend({
  /** Comma-separated attributes and relationships of `audit-records` to return. */
  "fields[audit-records]": z.string().optional(),
  "page[size]": z.coerce.number().int().min(1).max(200).default(50),
  "page[after]": z.string().optional(),
  "page[before]": z.string().optional(),
  /** Comma-separated, `-` for descending. Fields: `startedAt`. */
  sort: z.string().optional(),
});
