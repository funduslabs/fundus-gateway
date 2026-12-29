import { Button, Text } from "@fundusstack/module-sdk/components";
import type { ReactElement } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import type { ITourPartProps } from "../interfaces/ITourPartProps.ts";
import { TourCard } from "./TourCard.tsx";

/**
 * Says that the tour somebody asked for cannot be read right now.
 * @param props The tour.
 * @returns The card.
 */
export function TourLoadFailed({ controls }: ITourPartProps): ReactElement {
  const i18n = useI18n();
  return (
    <TourCard
      title={i18n.t("tour.label")}
      shouldFocus={controls.hasMoved}
      footer={
        <>
          <Button variant="primary" onClick={controls.retry}>
            {i18n.fixed("tour.retry")}
          </Button>
          <Button variant="secondary" onClick={controls.close}>
            {i18n.fixed("tour.close")}
          </Button>
        </>
      }
    >
      <Text>{i18n.fixed("tour.loadFailed")}</Text>
    </TourCard>
  );
}
