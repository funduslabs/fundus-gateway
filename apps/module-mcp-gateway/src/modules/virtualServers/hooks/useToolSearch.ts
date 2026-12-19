import { useDeferredValue, useState } from "react";
import type { IServerTools } from "../../../interfaces/IServerTools.ts";
import type { IToolSearch } from "../interfaces/IToolSearch.ts";

/**
 * A search over the names and descriptions of tools and their servers: all
 * tools of a server whose name or prefix matches, else its matching tools.
 * @param servers The approved servers with their tools.
 * @returns The search and the servers with the tools it finds.
 */
export function useToolSearch(servers: readonly IServerTools[]): IToolSearch {
  const [search, setSearch] = useState("");
  const query = useDeferredValue(search.trim().toLowerCase());
  const groups = servers.flatMap(({ server, tools }) => {
    const shown = matches(query, [server.name, server.prefix])
      ? tools
      : tools.filter((tool) => matches(query, [tool.name, tool.title, tool.description, tool.exposedName]));
    return shown.length === 0 ? [] : [{ server, tools: shown }];
  });
  return { search, setSearch, groups };
}

/** Whether `query` (lower case) occurs in any of `texts`, ignoring case. */
function matches(query: string, texts: readonly (string | null)[]): boolean {
  return query === "" || texts.some((text) => text?.toLowerCase().includes(query) === true);
}
