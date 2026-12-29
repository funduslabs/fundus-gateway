import { TOUR_STEPS, type ITourFocus } from "@fundusstack/gateway-sdk/contracts";
import { Button, Fieldset, RadioGroup, RadioGroupItem, Text } from "@fundusstack/module-sdk/components";
import { type ReactElement, useState } from "react";
import { useI18n } from "../../../hooks/useI18n.ts";
import { isKeyOf } from "../../../services/isKeyOf.ts";
import type { ITourPartProps } from "../interfaces/ITourPartProps.ts";
import { TourCard } from "./TourCard.tsx";
import { TourSaveFailed } from "./TourSaveFailed.tsx";

/** Texts of `tour.start`. */
const START = "tour.start";

/**
 * The choice of what to see, the same for everybody; the general tour is preselected.
 * @param props The tour.
 * @returns The card.
 */
export function TourStart({ controls }: ITourPartProps): ReactElement {
  const i18n = useI18n();
  const [focus, setFocus] = useState<ITourFocus>("general");
  return (
    <TourCard
      title={i18n.t(`${START}.title`)}
      shouldFocus={controls.hasMoved}
      footer={
        <>
          <Button variant="primary" isLoading={controls.isSaving} onClick={() => controls.start(focus)}>
            {i18n.fixed(`${START}.begin`)}
          </Button>
          <Button variant="secondary" disabled={controls.isSaving} onClick={controls.close}>
            {i18n.fixed(`${START}.notNow`)}
          </Button>
        </>
      }
    >
      <Text>{i18n.fixed(`${START}.description`)}</Text>
      <Fieldset legend={i18n.fixed(`${START}.focusLabel`)}>
        <RadioGroup
          value={focus}
          onValueChange={(value) => {
            if (isKeyOf(TOUR_STEPS, value)) setFocus(value);
          }}
        >
          {Object.keys(TOUR_STEPS).map((key) => (
            <RadioGroupItem
              key={key}
              value={key}
              label={i18n.fixed(`${START}.focus.${key}.title`)}
              description={i18n.fixed(`${START}.focus.${key}.description`)}
            />
          ))}
        </RadioGroup>
      </Fieldset>
      <TourSaveFailed controls={controls} />
    </TourCard>
  );
}
