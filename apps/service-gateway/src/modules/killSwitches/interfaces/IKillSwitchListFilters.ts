import type { IListRowsRequest } from "@fundusstack/server-sdk/http";

/** A page request of `listKillSwitchRows` with the filters of `listKillSwitches`; an empty list filters nothing. */
export interface IKillSwitchListFilters extends IListRowsRequest {
  /** Statuses: `active`, `releasing`, `released`. */
  readonly statuses: readonly string[];
  /** Scopes: `server`, `tool`, `person`. */
  readonly scopes: readonly string[];
  /** Server ids: kill switches of the server and of its tools. */
  readonly serverIds: readonly string[];
  /** Tool ids. */
  readonly toolIds: readonly string[];
  /** User or service account ids of stopped persons. */
  readonly personIds: readonly string[];
}
