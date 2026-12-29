import { Code, Text } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { IRecommendedToolsProps } from "../interfaces/IRecommendedToolsProps.ts";

/** Texts of `pages.access.recommended`. */
const RECOMMENDED = "pages.access.recommended";

/**
 * The tools a recommendation grants and the ones the server does not list.
 * @param props The recommendation.
 * @returns The sentences that name the tools.
 */
export function RecommendedTools({ recommendation }: IRecommendedToolsProps): ReactElement {
  const i18n = useI18n();
  return (
    <>
      <Text>
        {i18n.fixed(`${RECOMMENDED}.audience_${recommendation.audience}`)}{" "}
        {recommendation.tools.map((tool, index) => (
          <span key={tool.id}>
            {index === 0 ? "" : ", "}
            <Code>{tool.exposedName}</Code>
          </span>
        ))}
      </Text>
      {recommendation.missingTools.length === 0 ? null : (
        <Text tone="muted">
          {i18n.t(`${RECOMMENDED}.missing`, { tools: recommendation.missingTools.join(", ") })}
        </Text>
      )}
    </>
  );
}
