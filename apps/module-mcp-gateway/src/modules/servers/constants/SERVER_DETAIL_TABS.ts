import type { IServerTab } from "../interfaces/IServerTab.ts";

/** The gateway's own tabs of a server, in order; the tabs of other modules follow (`serverTabs`). */
export const SERVER_DETAIL_TABS = [
  "overview",
  "tools",
  "credentials",
  "virtualServers",
  "activity",
] as const satisfies readonly IServerTab[];
