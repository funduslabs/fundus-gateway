import { TOUR_STEPS } from "../constants/TOUR_STEPS.ts";
import type { ITourFocus } from "../interfaces/ITourFocus.ts";
import type { ITourStep } from "../interfaces/ITourStep.ts";

/**
 * Whether the guided tour has a step in a focus, also for a stored place
 * whose focus or step the tour no longer has.
 *
 * @param place - The focus and the step.
 * @returns `true` when the step is one of the focus.
 */
export function isStepOfFocus(place: { readonly focus: ITourFocus; readonly step: ITourStep }): boolean {
  return (
    Object.hasOwn(TOUR_STEPS, place.focus) && TOUR_STEPS[place.focus].some((step) => step === place.step)
  );
}
