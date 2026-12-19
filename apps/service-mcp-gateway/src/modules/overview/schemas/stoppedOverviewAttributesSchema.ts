import { z } from "zod";
import { countSchema } from "./countSchema.ts";
import { timestampSchema } from "./timestampSchema.ts";

/**
 * The attributes of a `stopped-overviews` resource: the kill switches in
 * effect and the blocked servers, each `null` for a caller who may not read it.
 */
export const stoppedOverviewAttributesSchema = z.strictObject({
  killSwitches: z
    .strictObject({
      servers: countSchema,
      tools: countSchema,
      persons: countSchema,
      latest: z.array(
        z.strictObject({
          killSwitchId: z.string(),
          scope: z.enum(["server", "tool"]),
          status: z.enum(["active", "releasing"]),
          serverId: z.string(),
          serverName: z.string().nullable(),
          toolId: z.string().nullable(),
          toolName: z.string().nullable(),
          triggeredAt: timestampSchema,
        }),
      ),
    })
    .nullable(),
  blockedServers: z
    .strictObject({
      count: countSchema,
      latest: z.array(z.strictObject({ serverId: z.string(), serverName: z.string() })),
    })
    .nullable(),
});
