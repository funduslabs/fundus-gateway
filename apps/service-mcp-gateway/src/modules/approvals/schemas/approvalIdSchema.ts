import { z } from "zod";

/** An approval id, a UUIDv7. */
export const approvalIdSchema = z.uuidv7("Must be an approval id.");
