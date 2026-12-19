import type { IRecommendedPermissionGrant } from "@fundusstack/mcp-gateway-sdk";

/** One application of a recommendation: the grant and the version of the recommendations it is based on. */
export interface IRecommendationApplication {
  /** The grant of the recommendation to a team or user. */
  readonly grant: IRecommendedPermissionGrant;
  /** The version of the server's recommendations, sent as `If-Match`. */
  readonly etag: string;
}
