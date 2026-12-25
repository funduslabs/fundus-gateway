import type { IDemoFeatureName } from "@fundusstack/mcp-gateway-contracts";

/** A feature of the gateway that is off in demos, and where its explanation stands. */
export interface IFeatureOffNoticeProps {
  /** The declared name of the feature. */
  readonly feature: IDemoFeatureName;
  /** `page` in place of a page, `inline` in place of a button or form; `inline` by default. */
  readonly variant?: "page" | "inline";
}
