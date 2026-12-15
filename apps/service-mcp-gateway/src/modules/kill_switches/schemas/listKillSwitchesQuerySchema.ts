import { z } from "zod";

/** Query parameters of `listKillSwitches`. */
export const listKillSwitchesQuerySchema = z.object({
  /** Comma-separated attributes and relationships of `kill-switches` to return. */
  "fields[kill-switches]": z.string().optional(),
  "page[size]": z.coerce.number().int().min(1).max(200).default(50),
  "page[after]": z.string().optional(),
  "page[before]": z.string().optional(),
  /** Comma-separated statuses (`active`, `releasing`, `released`). */
  "filter[status]": z.string().optional(),
  /** Comma-separated scopes (`server`, `tool`, `person`). */
  "filter[scope]": z.string().optional(),
  /** Comma-separated server ids: kill switches of the server and of its tools. */
  "filter[server]": z.string().optional(),
  /** Comma-separated tool ids. */
  "filter[tool]": z.string().optional(),
  /** Comma-separated user or service account ids of stopped persons. */
  "filter[person]": z.string().optional(),
  /** Comma-separated, `-` for descending. Fields: `triggeredAt`. */
  sort: z.string().optional(),
});
