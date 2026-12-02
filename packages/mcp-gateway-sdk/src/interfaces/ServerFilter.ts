import type { Server } from "./Server.ts";

/** The `filter[…]` of `servers.list`; list values match any of them. */
export interface ServerFilter {
  /** Statuses. */
  readonly status?: readonly Server["status"][];
  /** User or team ids of the owner. */
  readonly owner?: readonly string[];
  /** Text in the name, description or prefix, ignoring case. */
  readonly search?: string;
}
