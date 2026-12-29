import { Button, Text } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { ITourPartProps } from "../interfaces/ITourPartProps.ts";
import { TourCard } from "./TourCard.tsx";
import { TourSaveFailed } from "./TourSaveFailed.tsx";

/** Texts of `tour.resume`. */
const RESUME = "tour.resume";

/**
 * The way back into a tour that was left: go on, or start again.
 * @param props The tour.
 * @returns The card, or nothing without a tour that was left.
 */
export function TourResume({ controls }: ITourPartProps): ReactElement | null {
  const i18n = useI18n();
  const { position } = controls;
  if (position === undefined) return null;
  return (
    <TourCard
      title={i18n.t(`${RESUME}.title`)}
      shouldFocus={controls.hasMoved}
      actions={
        <Button variant="ghost" size="sm" onClick={controls.close}>
          {i18n.fixed("tour.close")}
        </Button>
      }
      footer={
        <>
          <Button variant="primary" isLoading={controls.isSaving} onClick={controls.resume}>
            {i18n.fixed(`${RESUME}.continue`)}
          </Button>
          <Button variant="secondary" disabled={controls.isSaving} onClick={controls.choose}>
            {i18n.fixed(`${RESUME}.restart`)}
          </Button>
        </>
      }
    >
      <Text>
        {i18n.t(`${RESUME}.description`, {
          step: position.index + 1,
          steps: position.steps.length,
          title: i18n.t(`tour.steps.${position.step}.title`),
        })}
      </Text>
      <TourSaveFailed controls={controls} />
    </TourCard>
  );
}
