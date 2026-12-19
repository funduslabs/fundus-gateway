import { z } from "zod";

/**
 * zod schema of the id of a resource of the gateway, a UUIDv7.
 *
 * @returns The zod schema that accepts exactly UUIDv7s.
 */
export function resourceIdSchema(): z.ZodUUID {
  return z.uuidv7("must be a UUIDv7.");
}
