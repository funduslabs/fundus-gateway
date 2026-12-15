import { z } from "zod";

/** Query parameters of `listApprovals`. */
export const listApprovalsQuerySchema = z.object({
  /** Comma-separated attributes and relationships of `approvals` to return. */
  "fields[approvals]": z.string().optional(),
  "page[size]": z.coerce.number().int().min(1).max(200).default(50),
  "page[after]": z.string().optional(),
  "page[before]": z.string().optional(),
  /** Comma-separated statuses; any of them matches. */
  "filter[status]": z.string().optional(),
  /** Comma-separated subject types; any of them matches. */
  "filter[subjectType]": z.string().optional(),
  /** Comma-separated subject ids; any of them matches. */
  "filter[subject]": z.string().optional(),
  /** Comma-separated, `-` for descending. Field: `createdAt`. */
  sort: z.string().optional(),
});
