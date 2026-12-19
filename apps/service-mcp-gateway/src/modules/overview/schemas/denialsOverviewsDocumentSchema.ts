import { z } from "zod";
import { auditReasons } from "../../audit/constants/auditReasons.ts";
import { auditCountShape } from "./auditCountShape.ts";
import { countSchema } from "./countSchema.ts";
import { timestampSchema } from "./timestampSchema.ts";

/** zod twin of `DenialsOverviewsDocument`: what was blocked in a time range. */
export const denialsOverviewsDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("denials-overviews"),
    id: z.string(),
    attributes: z.strictObject({
      from: timestampSchema,
      to: timestampSchema,
      ...auditCountShape,
      tools: countSchema,
      servers: countSchema,
      byReason: z.array(z.strictObject({ reason: z.enum(auditReasons), ...auditCountShape })),
      byServer: z.array(
        z.strictObject({ serverId: z.string(), serverName: z.string().nullable(), ...auditCountShape }),
      ),
      byTool: z.array(
        z.strictObject({
          toolId: z.string(),
          toolName: z.string().nullable(),
          serverId: z.string(),
          serverName: z.string().nullable(),
          ...auditCountShape,
        }),
      ),
      truncated: z.strictObject({ servers: z.boolean(), tools: z.boolean() }),
    }),
  }),
});
