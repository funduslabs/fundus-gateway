import type { IRecommendedPermission } from "@fundusstack/gateway-sdk";

/** The recommendation whose tools are listed. */
export interface IRecommendedToolsProps {
  /** The recommendation. */
  readonly recommendation: IRecommendedPermission;
}
