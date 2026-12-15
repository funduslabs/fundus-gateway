import { z } from "zod";

/** A server id, a UUIDv7. */
export const serverIdSchema = z.uuidv7("Must be a server id.");
