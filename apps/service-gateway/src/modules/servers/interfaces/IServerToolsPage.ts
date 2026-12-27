import type { IListRowsRequest } from "@fundusstack/server-sdk/http";

/** A page request of `listToolRows`: the tools of one server. */
export interface IServerToolsPage extends IListRowsRequest {
  /** The server. */
  readonly serverId: string;
}
