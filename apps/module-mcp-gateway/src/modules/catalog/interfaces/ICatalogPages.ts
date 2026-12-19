import type { useCatalogVirtualServers } from "@fundusstack/mcp-gateway-sdk/react";
import type { Dispatch, SetStateAction } from "react";

/** The pages of the catalog: the search, whether unusable tools are shown, and the current page. */
export interface ICatalogPages {
  /** The search as entered. */
  readonly search: string;
  /** Changes the search and goes back to the first page. */
  readonly changeSearch: (search: string) => void;
  /** The search as it is asked for: trimmed and deferred. */
  readonly query: string;
  /** Whether the tools the person cannot use yet are shown too. */
  readonly isShowingEverything: boolean;
  /** Shows the tools the person cannot use yet, or hides them, and goes back to the first page. */
  readonly showEverything: (isShowingEverything: boolean) => void;
  /** The cursors of the pages before the current one, and the current one's; `undefined` for the first page. */
  readonly cursors: readonly (string | undefined)[];
  /** Changes the cursors. */
  readonly setCursors: Dispatch<SetStateAction<readonly (string | undefined)[]>>;
  /** The query of the current page. */
  readonly catalog: ReturnType<typeof useCatalogVirtualServers>;
  /** The cursor of the page that replaces an empty one with more to read. */
  readonly skipTo: string | undefined;
  /** Whether the catalog holds nothing for the filters at all. */
  readonly isEmpty: boolean;
}
