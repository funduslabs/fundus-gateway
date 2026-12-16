import type { RecommendedPermission } from "@fundusstack/mcp-gateway-sdk";

/** The recommendation whose tools are listed. */
export interface IRecommendedToolsProps {
  /** The recommendation. */
  readonly recommendation: RecommendedPermission;
}
