import { z } from "zod";

/** An audit record id, a UUIDv7. */
export const auditRecordIdSchema = z.uuidv7("Must be an audit record id.");
