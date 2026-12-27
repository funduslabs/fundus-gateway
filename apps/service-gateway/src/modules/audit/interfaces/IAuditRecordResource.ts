import type { z } from "zod";
import type { auditRecordsSchema } from "../schemas/auditRecordsSchema.ts";

/** An `audit-records` resource object. */
export type IAuditRecordResource = z.infer<typeof auditRecordsSchema>;
