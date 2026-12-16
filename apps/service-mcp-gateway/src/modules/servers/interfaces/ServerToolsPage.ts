import type { ListRowsRequest } from "@fundusstack/server";

/** A page request of `listToolRows`: the tools of one server. */
export interface ServerToolsPage extends ListRowsRequest {
  /** The server. */
  readonly serverId: string;
}
