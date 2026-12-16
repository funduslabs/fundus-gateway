import type { useCatalogVirtualServers } from "@fundusstack/mcp-gateway-sdk/react";
import type { Dispatch, SetStateAction } from "react";
import type { CatalogCursors } from "./CatalogCursors.ts";

/** The pages of the catalog: the search, whether unusable tools are shown, and the current page. */
export interface ICatalogPages {
  /** The search as entered. */
  readonly search: string;
  /** Changes the search and goes back to the first page. */
  readonly changeSearch: (search: string) => void;
  /** The search as it is asked for: trimmed and deferred. */
  readonly query: string;
  /** Whether the tools the person cannot use yet are shown too. */
  readonly everything: boolean;
  /** Shows the tools the person cannot use yet, or hides them, and goes back to the first page. */
  readonly showEverything: (everything: boolean) => void;
  /** The cursors of the pages read so far. */
  readonly cursors: CatalogCursors;
  /** Changes the cursors. */
  readonly setCursors: Dispatch<SetStateAction<CatalogCursors>>;
  /** The query of the current page. */
  readonly catalog: ReturnType<typeof useCatalogVirtualServers>;
  /** The cursor of the page that replaces an empty one with more to read. */
  readonly skipTo: string | undefined;
  /** Whether the catalog holds nothing for the filters at all. */
  readonly nothing: boolean;
}
