import { z } from "zod";
import { auditRecordIdSchema } from "./auditRecordIdSchema.ts";

/** Path parameters of `/v1/audit-records/{id}`; a malformed id is a `404`. */
export const auditRecordPathSchema = z.object({ id: auditRecordIdSchema });
