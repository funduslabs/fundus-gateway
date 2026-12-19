import type { IRecommendedPermission } from "@fundusstack/mcp-gateway-sdk";

/** The recommendation a dialog was opened for, at the version of the recommendations it was read with. */
export interface IConfirmedRecommendation {
  /** The recommendation as it was when the dialog opened. */
  readonly recommendation: IRecommendedPermission;
  /** The version of the server's recommendations it was read with, sent as `If-Match`. */
  readonly etag: string;
}
