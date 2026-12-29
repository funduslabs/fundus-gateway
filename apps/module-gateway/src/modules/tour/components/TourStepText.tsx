import { Text } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { ITourPartProps } from "../interfaces/ITourPartProps.ts";
import { TourCallStep } from "./TourCallStep.tsx";
import { TourDecisionStep } from "./TourDecisionStep.tsx";
import { TourObservedStep } from "./TourObservedStep.tsx";
import { TourStoppedStep } from "./TourStoppedStep.tsx";

/**
 * What a step says. Steps about something in the data look at the data, so
 * they explain instead of promising what is no longer there.
 * @param props The tour, at the step.
 * @returns The text and what there is to do.
 */
export function TourStepText({ controls }: ITourPartProps): ReactElement | null {
  const i18n = useI18n();
  const { position } = controls;
  if (position === undefined) return null;
  const { step, call } = position;
  switch (step) {
    case "approvals":
    case "reidentifications":
      return <TourDecisionStep step={step} />;
    case "stopped":
    case "blocked":
      return <TourStoppedStep step={step} />;
    case "observed":
      return <TourObservedStep />;
    case "call":
      return <TourCallStep controls={controls} />;
    case "proof":
      return (
        <Text>{i18n.fixed(call === "none" ? "tour.steps.proof.changed" : "tour.steps.proof.text")}</Text>
      );
    default:
      return <Text>{i18n.fixed(`tour.steps.${step}.text`)}</Text>;
  }
}
