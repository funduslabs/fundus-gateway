import type { IReidentification } from "./IReidentification.ts";

/** The `filter[…]` of `reidentifications.list`; list values match any of them. */
export interface IReidentificationFilter {
  /** Statuses. */
  readonly status?: readonly IReidentification["status"][];
}
