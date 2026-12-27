import { z } from "zod";

/** A re-identification id, a UUIDv7. */
export const reidentificationIdSchema = z.uuidv7("Must be a re-identification id.");
