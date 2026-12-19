import type { SERVER_STATUS_FILTERS } from "../constants/SERVER_STATUS_FILTERS.ts";

/** A status filter of the server list, by name. */
export type IServerStatusFilter = keyof typeof SERVER_STATUS_FILTERS;
