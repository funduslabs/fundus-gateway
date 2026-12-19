import { z } from "zod";
import { CONNECTION_STATUSES } from "../constants/CONNECTION_STATUSES.ts";

/** zod twin of `Connections`: one `connections` resource object, a person's connection; never a token. */
export const connectionsSchema = z.strictObject({
  type: z.literal("connections"),
  id: z.string(),
  attributes: z.strictObject({
    serverName: z.string(),
    status: z.enum(CONNECTION_STATUSES),
    connectedAt: z.iso.datetime({ offset: true }),
    lastUsedAt: z.iso.datetime({ offset: true }).nullable(),
    scopes: z.array(z.string()).nullable(),
  }),
  relationships: z.strictObject({
    server: z.strictObject({ data: z.strictObject({ type: z.literal("servers"), id: z.string() }) }),
  }),
});
