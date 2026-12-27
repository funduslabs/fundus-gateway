import { z } from "zod";
import { resourceIdSchema } from "./resourceIdSchema.ts";

/**
 * `data` of an event that carries only its server; also a person who
 * connected or disconnected their account, pseudonymised and without the
 * connection's id.
 */
export const serverDataSchema: z.ZodObject<{ serverId: z.ZodUUID }, z.core.$strict> = z.strictObject({
  serverId: resourceIdSchema(),
});
