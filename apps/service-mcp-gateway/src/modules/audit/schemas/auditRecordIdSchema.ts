import { z } from "zod";

/** An audit record id, UUIDv7. */
export const auditRecordIdSchema = z.uuidv7("Must be an audit record id.");
