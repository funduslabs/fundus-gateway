import { Button } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import { useTourPage } from "../hooks/useTourPage.ts";
import type { ITourPartProps } from "../interfaces/ITourPartProps.ts";
import { TourCard } from "./TourCard.tsx";
import { TourSaveFailed } from "./TourSaveFailed.tsx";
import { TourStepText } from "./TourStepText.tsx";

/**
 * A step of the tour, on every page of the console while the tour runs.
 * @param props The tour.
 * @returns The card, or nothing before the first start.
 */
export function TourStep({ controls }: ITourPartProps): ReactElement | null {
  const i18n = useI18n();
  const { position } = controls;
  if (position === undefined) return null;
  const isWithoutCall = position.step === "proof" && position.call === "none";
  return (
    <TourCard
      key={position.step}
      title={i18n.t(isWithoutCall ? "tour.steps.proof.changedTitle" : `tour.steps.${position.step}.title`)}
      description={i18n.t("tour.progress", { step: position.index + 1, steps: position.steps.length })}
      shouldFocus={controls.hasMoved}
      actions={
        <Button variant="ghost" size="sm" disabled={controls.isSaving} onClick={controls.leave}>
          {i18n.fixed("tour.leave")}
        </Button>
      }
      footer={<TourStepButtons controls={controls} />}
    >
      <TourStepText controls={controls} />
      <TourSaveFailed controls={controls} />
    </TourCard>
  );
}

/** Back, next or finish, and the way to the page of the step from any other page. */
function TourStepButtons({ controls }: ITourPartProps) {
  const i18n = useI18n();
  const pages = useTourPage();
  const { position, isSaving } = controls;
  if (position === undefined) return null;
  const isLast = position.index === position.steps.length - 1;
  return (
    <>
      <Button
        variant="secondary"
        disabled={isSaving || position.index === 0}
        onClick={() => controls.move(-1)}
      >
        {i18n.fixed("tour.back")}
      </Button>
      <Button
        variant="primary"
        isLoading={isSaving}
        onClick={() => (isLast ? controls.finish() : controls.move(1))}
      >
        {i18n.fixed(isLast ? "tour.finish" : "tour.next")}
      </Button>
      {pages.isOpen(position.step) ? null : (
        <Button variant="ghost" onClick={() => pages.open(position.step)}>
          {i18n.fixed("tour.openPage")}
        </Button>
      )}
    </>
  );
}
