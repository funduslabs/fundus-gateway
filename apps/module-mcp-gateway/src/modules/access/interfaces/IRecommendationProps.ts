import type { RecommendedPermission, Server } from "@fundusstack/mcp-gateway-sdk";

/** A recommendation of a server's template, at the version it was read. */
export interface IRecommendationProps {
  /** The server. */
  readonly server: Server;
  /** The recommendation as read last. */
  readonly recommendation: RecommendedPermission;
  /** The version of the server's recommendations. */
  readonly etag: string;
}
