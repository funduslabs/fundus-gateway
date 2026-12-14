import type { z } from "zod";
import type { auditRecordFieldsSchema } from "../schemas/auditRecordFieldsSchema.ts";

/** The fields of a record the audit API and exports show. */
export type AuditRecordFields = z.infer<typeof auditRecordFieldsSchema>;
