import { z } from "zod";

/** A tool id, a UUIDv7. */
export const toolIdSchema = z.uuidv7("Must be a tool id.");
