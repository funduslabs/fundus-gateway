import { z } from "zod";

/** A point in time of a filter: ISO 8601 with an offset, at most milliseconds, the precision of a record. */
const time = z.iso
  .datetime({ offset: true, message: "Must be an ISO 8601 timestamp with an offset." })
  .refine((value) => !/\.\d{4,}/u.test(value), "Must not be more precise than milliseconds.");

/**
 * The filters of `listAuditRecords` and `exportAuditRecords`. A client is
 * filtered by its label ("Client 2", "Console"), never by its id.
 */
export const auditRecordFilterQuerySchema = z.object({
  /** Records started at or after this time. */
  "filter[from]": time.optional(),
  /** Records started before this time. */
  "filter[to]": time.optional(),
  /** Comma-separated decisions (`allowed`, `denied`, `observed`). */
  "filter[decision]": z.string().optional(),
  /** Comma-separated reasons (`granted`, `permission_missing`, …). */
  "filter[reason]": z.string().optional(),
  /** Comma-separated outcomes (`succeeded`, `failed`, `denied`, …). */
  "filter[outcome]": z.string().optional(),
  /** Comma-separated virtual server ids. */
  "filter[virtualServer]": z.string().optional(),
  /** Comma-separated server ids. */
  "filter[server]": z.string().optional(),
  /** Comma-separated tool ids. */
  "filter[tool]": z.string().optional(),
  /** Comma-separated principals: pseudonyms `psn_…` or service account ids. */
  "filter[principal]": z.string().optional(),
  /** Comma-separated client labels: `Client 1`, `Client 2`, …, and `Console`. */
  "filter[client]": z.string().optional(),
});
