import { z } from "zod";

/** A grant id, a UUIDv7. */
export const permissionIdSchema = z.uuidv7("Must be a permission id.");
