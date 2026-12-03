import { z } from "zod";
import { auditRecordsSchema } from "./auditRecordsSchema.ts";

/** zod twin of `AuditRecordsDocument`: one audit record. */
export const auditRecordsDocumentSchema = z.strictObject({ data: auditRecordsSchema });
