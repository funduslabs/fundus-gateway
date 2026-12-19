import { SERVER_STATUS_FILTERS } from "../constants/SERVER_STATUS_FILTERS.ts";
import type { IServerStatusFilter } from "../interfaces/IServerStatusFilter.ts";
import { isKeyOf } from "./isKeyOf.ts";

/**
 * The status filter the URL's search parameters name in `status`; `all` for none or an unknown one.
 * @param search The URL's search parameters.
 * @returns The status filter.
 */
export function serverStatusFilterOf(search: Readonly<Record<string, unknown>>): IServerStatusFilter {
  const named = search["status"];
  return isKeyOf(SERVER_STATUS_FILTERS, named) ? named : "all";
}
