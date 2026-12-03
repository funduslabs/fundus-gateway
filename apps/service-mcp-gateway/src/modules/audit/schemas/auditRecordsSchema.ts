import { z } from "zod";
import { auditExplanationSchema } from "./auditExplanationSchema.ts";
import { auditRecordFieldsSchema } from "./auditRecordFieldsSchema.ts";

/** A to-one relationship to a resource of `type`, or `null`. */
function toOptionalOne<TType extends string>(type: TType) {
  return z.strictObject({
    data: z.strictObject({ type: z.literal(type), id: z.string() }).nullable(),
  });
}

/** zod twin of `AuditRecords`: one `audit-records` resource object. */
export const auditRecordsSchema = z.strictObject({
  type: z.literal("audit-records"),
  id: z.string(),
  attributes: auditRecordFieldsSchema.extend({ explanation: auditExplanationSchema }),
  relationships: z.strictObject({
    virtualServer: z.strictObject({
      data: z.strictObject({ type: z.literal("virtual-servers"), id: z.string() }),
    }),
    server: toOptionalOne("servers"),
    tool: toOptionalOne("tools"),
    prompt: toOptionalOne("prompts"),
  }),
});
