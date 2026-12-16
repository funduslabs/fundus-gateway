import type { serverStatusFilters } from "../constants/serverStatusFilters.ts";

/** A status filter of the server list, by name. */
export type ServerStatusFilter = keyof typeof serverStatusFilters;
