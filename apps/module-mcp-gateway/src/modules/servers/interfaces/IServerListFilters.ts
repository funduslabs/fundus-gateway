import type { ServerStatusFilter } from "../../../interfaces/ServerStatusFilter.ts";

/** The filters of the server list and their setters. */
export interface IServerListFilters {
  /** The search over name, description and prefix, as entered. */
  readonly search: string;
  /** Changes the search. */
  readonly setSearch: (search: string) => void;
  /** The status filter, from the URL's `status`. */
  readonly status: ServerStatusFilter;
  /** Changes the status filter in the URL. */
  readonly setStatus: (status: ServerStatusFilter) => void;
  /** Whether only the session's user's servers are listed. */
  readonly mine: boolean;
  /** Changes whether only the session's user's servers are listed. */
  readonly setMine: (mine: boolean) => void;
}
