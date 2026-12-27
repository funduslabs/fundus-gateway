import type { IDemoFeatureName } from "@fundusstack/gateway-sdk/contracts";
import { useFeature } from "@fundusstack/module-sdk";

/**
 * Whether a feature of the gateway is off because the organization is a
 * demo: its button or form is hidden and `FeatureOffNotice` explains why.
 * While the platform does not say it, the feature is shown; the service
 * decides anyway.
 * @param feature The declared name of the feature.
 * @returns True only when the platform says that it is off.
 */
export function useIsFeatureOff(feature: IDemoFeatureName): boolean {
  return useFeature(feature).status === "off";
}
