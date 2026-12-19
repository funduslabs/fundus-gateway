import { useCatalogVirtualServers } from "@fundusstack/mcp-gateway-sdk/react";
import { useDeferredValue, useState } from "react";
import type { ICatalogPages } from "../interfaces/ICatalogPages.ts";

/**
 * The filter of the catalog's query: the search, and usability unless everything is shown.
 * @param query The trimmed search; empty searches nothing.
 * @param isShowingEverything Whether the tools the person cannot use yet are shown too.
 * @returns The filter.
 */
function filterOf(
  query: string,
  isShowingEverything: boolean,
): { readonly search?: string; readonly isUsable?: "true" } {
  return { ...(query === "" ? {} : { search: query }), ...(isShowingEverything ? {} : { isUsable: "true" }) };
}

/**
 * The virtual servers of the catalog by name, a page at a time, filtered by
 * a search and, unless the person asks for everything, by what they can use
 * now. An empty page with more to read is skipped.
 * @returns The pages of the catalog.
 */
export function useCatalogPages(): ICatalogPages {
  const [search, setSearch] = useState("");
  const [isShowingEverything, setIsShowingEverything] = useState(false);
  const query = useDeferredValue(search.trim());
  // The cursors of the pages before the current one, and the current one's.
  const [cursors, setCursors] = useState<readonly (string | undefined)[]>([undefined]);
  const after = cursors.at(-1);
  const catalog = useCatalogVirtualServers({
    sort: "name",
    filter: filterOf(query, isShowingEverything),
    ...(after === undefined ? {} : { after }),
  });
  const page = catalog.data;
  // A page filtered by usability can be empty with more to read: the next one takes its
  // place, set while rendering so the empty page is never shown; its query has a new key, so this runs once.
  const skipTo = page !== undefined && page.items.length === 0 ? page.after : undefined;
  if (skipTo !== undefined && skipTo !== after) setCursors([...cursors.slice(0, -1), skipTo]);
  const isEmpty =
    page !== undefined && page.items.length === 0 && page.after === undefined && cursors.length === 1;
  const showEverything = (shouldShowEverything: boolean) => {
    setIsShowingEverything(shouldShowEverything);
    setCursors([undefined]);
  };
  const changeSearch = (next: string) => {
    setSearch(next);
    setCursors([undefined]);
  };
  return {
    search,
    changeSearch,
    query,
    isShowingEverything,
    showEverything,
    cursors,
    setCursors,
    catalog,
    skipTo,
    isEmpty,
  };
}
