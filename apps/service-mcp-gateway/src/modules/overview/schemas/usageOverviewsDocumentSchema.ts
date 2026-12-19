import { z } from "zod";
import { countSchema } from "./countSchema.ts";
import { timestampSchema } from "./timestampSchema.ts";
import { USAGE_COUNT_SHAPE } from "./USAGE_COUNT_SHAPE.ts";

/** zod twin of `UsageOverviewsDocument`: which systems were called through which virtual servers. */
export const usageOverviewsDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("usage-overviews"),
    id: z.string(),
    attributes: z.strictObject({
      from: timestampSchema,
      to: timestampSchema,
      ...USAGE_COUNT_SHAPE,
      servers: countSchema,
      virtualServers: countSchema,
      byServer: z.array(
        z.strictObject({ serverId: z.string(), serverName: z.string().nullable(), ...USAGE_COUNT_SHAPE }),
      ),
      byVirtualServer: z.array(
        z.strictObject({
          virtualServerId: z.string(),
          virtualServerName: z.string().nullable(),
          ...USAGE_COUNT_SHAPE,
        }),
      ),
      truncated: z.strictObject({ servers: z.boolean(), virtualServers: z.boolean() }), // oxlint-disable-line fundus/names -- API attribute, renamed with the wire names (FUN-262)
    }),
  }),
});
