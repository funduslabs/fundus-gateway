import { z } from "zod";

/** A timestamp with an offset, to the millisecond at most, as the audit records keep them. */
export const auditTimestampSchema = z.iso
  .datetime({ offset: true })
  .refine((value) => !/\.\d{4,}/.test(value), "At most millisecond precision.");
