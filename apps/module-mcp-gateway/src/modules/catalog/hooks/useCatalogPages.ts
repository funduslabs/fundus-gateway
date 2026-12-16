import { useCatalogVirtualServers } from "@fundusstack/mcp-gateway-sdk/react";
import { useDeferredValue, useState } from "react";
import type { CatalogCursors } from "../interfaces/CatalogCursors.ts";
import type { ICatalogPages } from "../interfaces/ICatalogPages.ts";

/**
 * The virtual servers of the catalog by name, a page at a time, filtered by
 * a search and, unless the person asks for everything, by what they can use
 * now. An empty page with more to read is skipped.
 * @returns The pages of the catalog.
 */
export function useCatalogPages(): ICatalogPages {
  const [search, setSearch] = useState("");
  const [everything, setEverything] = useState(false);
  const query = useDeferredValue(search.trim());
  // The cursors of the pages before the current one, and the current one's.
  const [cursors, setCursors] = useState<CatalogCursors>([undefined]);
  const after = cursors.at(-1);
  const catalog = useCatalogVirtualServers({
    sort: "name",
    filter: { ...(query === "" ? {} : { search: query }), ...(everything ? {} : { usable: "true" }) },
    ...(after === undefined ? {} : { after }),
  });
  const page = catalog.data;
  // A page filtered by usability can be empty with more to read: the next one takes its
  // place, set while rendering so the empty page is never shown; its query has a new key, so this runs once.
  const skipTo = page !== undefined && page.items.length === 0 ? page.after : undefined;
  if (skipTo !== undefined && skipTo !== after) setCursors([...cursors.slice(0, -1), skipTo]);
  const nothing =
    page !== undefined && page.items.length === 0 && page.after === undefined && cursors.length === 1;
  const showEverything = (next: boolean) => {
    setEverything(next);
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
    everything,
    showEverything,
    cursors,
    setCursors,
    catalog,
    skipTo,
    nothing,
  };
}
