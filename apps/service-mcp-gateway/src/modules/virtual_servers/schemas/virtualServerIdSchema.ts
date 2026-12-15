import { z } from "zod";

/** A virtual server id, a UUIDv7. */
export const virtualServerIdSchema = z.uuidv7("Must be a virtual server id.");
