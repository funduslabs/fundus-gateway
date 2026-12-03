import { z } from "zod";
import { countSchema, timestampSchema, usageCountShape } from "./overviewCountSchemas.ts";

/** zod twin of `UsageOverviewsDocument`: which systems were called through which virtual servers (ADR 0031 §3). */
export const usageOverviewsDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("usage-overviews"),
    id: z.string(),
    attributes: z.strictObject({
      from: timestampSchema,
      to: timestampSchema,
      ...usageCountShape,
      servers: countSchema,
      virtualServers: countSchema,
      byServer: z.array(
        z.strictObject({ serverId: z.string(), serverName: z.string().nullable(), ...usageCountShape }),
      ),
      byVirtualServer: z.array(
        z.strictObject({
          virtualServerId: z.string(),
          virtualServerName: z.string().nullable(),
          ...usageCountShape,
        }),
      ),
      truncated: z.strictObject({ servers: z.boolean(), virtualServers: z.boolean() }),
    }),
  }),
});
