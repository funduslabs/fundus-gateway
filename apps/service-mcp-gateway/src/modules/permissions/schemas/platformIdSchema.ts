import { z } from "zod";

/**
 * The id of a principal or team of the platform, a UUIDv7.
 * @param description - What the id names, such as `a user id`.
 * @returns The schema.
 */
export function platformIdSchema(description: string): z.ZodUUID {
  return z.uuidv7(`Must be ${description}.`);
}
