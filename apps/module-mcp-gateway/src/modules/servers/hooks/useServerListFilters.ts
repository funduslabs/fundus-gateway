import { useNavigate, useSearch } from "@tanstack/react-router";
import { useState } from "react";
import { consoleAreas } from "../../../constants/consoleAreas.ts";
import { useConsolePath } from "../../../hooks/useConsolePath.ts";
import type { IServerStatusFilter } from "../../../interfaces/IServerStatusFilter.ts";
import { serverStatusFilterOf } from "../../../services/serverStatusFilterOf.ts";
import type { IServerListFilters } from "../interfaces/IServerListFilters.ts";

/**
 * The filters of the server list: the status in the URL's `status`, so the
 * overview links to the blocked ones, the owner and the search.
 * @returns The filters and their setters.
 */
export function useServerListFilters(): IServerListFilters {
  const path = useConsolePath();
  const [search, setSearch] = useState("");
  const navigate = useNavigate();
  const status = serverStatusFilterOf(useSearch({ strict: false }));
  const setStatus = (next: IServerStatusFilter) =>
    void navigate({
      to: path(consoleAreas.servers),
      search: next === "all" ? {} : { status: next },
      replace: true,
    });
  const [isMine, setIsMine] = useState(false);
  return { search, setSearch, status, setStatus, isMine, setIsMine };
}
