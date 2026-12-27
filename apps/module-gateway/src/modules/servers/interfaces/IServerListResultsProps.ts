import type { useServers } from "@fundusstack/gateway-sdk/react";

/** The page of servers the list shows. */
export interface IServerListResultsProps {
  /** The query of the page. */
  readonly servers: ReturnType<typeof useServers>;
}
