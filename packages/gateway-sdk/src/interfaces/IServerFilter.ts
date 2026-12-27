import type { IServer } from "./IServer.ts";

/** The `filter[…]` of `servers.list`; list values match any of them. */
export interface IServerFilter {
  /** Statuses. */
  readonly status?: readonly IServer["status"][];
  /** User or team ids of the owner. */
  readonly owner?: readonly string[];
  /** Text in the name, description or prefix, ignoring case. */
  readonly search?: string;
}
