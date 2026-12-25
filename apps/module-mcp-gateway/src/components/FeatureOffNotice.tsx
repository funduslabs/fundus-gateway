import { DEMO_FEATURES } from "@fundusstack/mcp-gateway-contracts";
import { useFeature } from "@fundusstack/module-sdk";
import { FeatureOffInDemo } from "@fundusstack/ui";
import type { ReactElement } from "react";
import { useI18n } from "../hooks/useI18n.ts";
import type { IFeatureOffNoticeProps } from "../interfaces/IFeatureOffNoticeProps.ts";

/**
 * What stands in place of a button, form or page of a feature that is off in
 * this demo: the platform's shared explanation with "Talk to us".
 * @param props The feature, and whether the explanation stands for a page.
 * @returns The explanation, or nothing where the feature is available.
 */
export function FeatureOffNotice({
  feature,
  variant = "inline",
}: IFeatureOffNoticeProps): ReactElement | null {
  const { language } = useI18n();
  const state = useFeature(feature);
  if (state.status !== "off") return null;
  const title = DEMO_FEATURES.find(({ name }) => name === feature)?.title[language];
  return (
    <FeatureOffInDemo
      className="mb-6"
      variant={variant}
      feature={title}
      contactUrl={state.contactUrl}
      onContact={state.onContact}
    />
  );
}
