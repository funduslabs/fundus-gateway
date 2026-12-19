import type { ListRowsRequest } from "@fundusstack/server";

/** A page request of `listToolRows`: the tools of one server. */
export interface IServerToolsPage extends ListRowsRequest {
  /** The server. */
  readonly serverId: string;
}
