import { z } from "zod";

/** A connection id, UUIDv7. */
export const connectionIdSchema = z.uuidv7("Must be a connection id.");
