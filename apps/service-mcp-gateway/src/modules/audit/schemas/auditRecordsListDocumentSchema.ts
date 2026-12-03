import { z } from "zod";
import { listLinksSchema } from "../../../shared/http/listLinksSchema.ts";
import { auditRecordsSchema } from "./auditRecordsSchema.ts";

/** zod twin of `AuditRecordsListDocument`: a page of audit records. */
export const auditRecordsListDocumentSchema = z.strictObject({
  data: z.array(auditRecordsSchema),
  links: listLinksSchema,
});
