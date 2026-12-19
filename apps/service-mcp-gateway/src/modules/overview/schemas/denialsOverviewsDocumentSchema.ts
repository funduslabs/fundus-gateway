import { z } from "zod";
import { AUDIT_REASONS } from "../../../constants/AUDIT_REASONS.ts";
import { AUDIT_COUNT_SHAPE } from "./AUDIT_COUNT_SHAPE.ts";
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
      ...AUDIT_COUNT_SHAPE,
      tools: countSchema,
      servers: countSchema,
      byReason: z.array(z.strictObject({ reason: z.enum(AUDIT_REASONS), ...AUDIT_COUNT_SHAPE })),
      byServer: z.array(
        z.strictObject({ serverId: z.string(), serverName: z.string().nullable(), ...AUDIT_COUNT_SHAPE }),
      ),
      byTool: z.array(
        z.strictObject({
          toolId: z.string(),
          toolName: z.string().nullable(),
          serverId: z.string(),
          serverName: z.string().nullable(),
          ...AUDIT_COUNT_SHAPE,
        }),
      ),
      truncated: z.strictObject({ servers: z.boolean(), tools: z.boolean() }), // oxlint-disable-line fundus/names -- API attribute, renamed with the wire names (FUN-262)
    }),
  }),
});
