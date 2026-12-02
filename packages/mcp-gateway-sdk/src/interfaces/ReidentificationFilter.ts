import type { Reidentification } from "./Reidentification.ts";

/** The `filter[…]` of `reidentifications.list`; list values match any of them. */
export interface ReidentificationFilter {
  /** Statuses. */
  readonly status?: readonly Reidentification["status"][];
}
