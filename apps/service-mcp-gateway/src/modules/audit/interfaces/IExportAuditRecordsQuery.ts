import type { z } from "zod";
import type { exportAuditRecordsQuerySchema } from "../schemas/exportAuditRecordsQuerySchema.ts";

/** The parsed query parameters of `exportAuditRecords`: the format and the filters, with the start of the range. */
export type IExportAuditRecordsQuery = z.infer<typeof exportAuditRecordsQuerySchema>;
