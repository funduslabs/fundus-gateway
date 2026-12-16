import { serverStatusFilters } from "../constants/serverStatusFilters.ts";
import type { ServerStatusFilter } from "../interfaces/ServerStatusFilter.ts";

/**
 * The status filter the URL's search parameters name in `status`; `all` for none or an unknown one.
 * @param search The URL's search parameters.
 * @returns The status filter.
 */
export function serverStatusFilterOf(search: Readonly<Record<string, unknown>>): ServerStatusFilter {
  const named = search["status"];
  return typeof named === "string" && Object.hasOwn(serverStatusFilters, named)
    ? (named as ServerStatusFilter)
    : "all";
}
