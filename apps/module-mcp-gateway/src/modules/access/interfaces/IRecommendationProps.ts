import type { IRecommendedPermission, IServer } from "@fundusstack/mcp-gateway-sdk";

/** A recommendation of a server's template, at the version it was read. */
export interface IRecommendationProps {
  /** The server. */
  readonly server: IServer;
  /** The recommendation as read last. */
  readonly recommendation: IRecommendedPermission;
  /** The version of the server's recommendations. */
  readonly etag: string;
}
