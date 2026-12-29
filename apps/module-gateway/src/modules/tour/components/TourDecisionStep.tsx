import { usePendingOverview } from "@fundusstack/gateway-sdk/react";
import { Text } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { ITourDecisionStepProps } from "../interfaces/ITourDecisionStepProps.ts";

/**
 * A step in which the person decides a real request. Once none waits any
 * more, by their decision or an earlier one, it says so by itself.
 * @param props The step.
 * @returns The text, and what to do or what was decided.
 */
export function TourDecisionStep({ step }: ITourDecisionStepProps): ReactElement {
  const i18n = useI18n();
  const pending = usePendingOverview();
  const waiting =
    step === "approvals" ? pending.data?.approvals?.servers.count : pending.data?.reidentifications?.count;
  return (
    <>
      <Text>{i18n.fixed(`tour.steps.${step}.text`)}</Text>
      <output>
        {pending.isPending ? null : (
          <Text as="span" weight="medium">
            {i18n.fixed(`tour.steps.${step}.${waiting === 0 ? "done" : "task"}`)}
          </Text>
        )}
      </output>
    </>
  );
}
