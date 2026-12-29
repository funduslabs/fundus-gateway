import { CodeBlock, Text } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { ITourCallOutcomeProps } from "../interfaces/ITourCallOutcomeProps.ts";

/** Texts of `tour.steps.call`. */
const CALL = "tour.steps.call";

/**
 * What came of the person's call, announced to screen readers: the tour
 * still waits, a client's call arrived, or the browser's was answered,
 * refused or failed.
 * @param props The call so far and the browser's answer.
 * @returns The status, with the tool's answer below.
 */
export function TourCallOutcome({ made, canNotice, answer }: ITourCallOutcomeProps): ReactElement {
  const i18n = useI18n();
  const state = answer?.kind ?? (made === "none" ? "waiting" : "arrived");
  return (
    <>
      <output>
        {state === "waiting" && !canNotice ? null : (
          <Text as="span" weight="medium">
            {i18n.fixed(`${CALL}.${state}`)}
          </Text>
        )}
      </output>
      {answer?.kind === "answered" ? (
        <CodeBlock code={answer.text} isCopyable={false} className="max-h-64 overflow-auto" />
      ) : null}
    </>
  );
}
