import { z } from "zod";

/**
 * The id of a principal or team of the platform, a UUIDv7.
 * @param description - What the id names, such as `a user id`.
 * @returns The schema.
 */
export function platformIdSchema(description: string): z.ZodUUID {
  return z.uuidv7(`Must be ${description}.`);
}

/** A grant id, a UUIDv7. */
export const permissionIdSchema = z.uuidv7("Must be a permission id.");

/** A server id, a UUIDv7. */
export const serverIdSchema = z.uuidv7("Must be a server id.");

/** A tool id, a UUIDv7. */
export const toolIdSchema = z.uuidv7("Must be a tool id.");
