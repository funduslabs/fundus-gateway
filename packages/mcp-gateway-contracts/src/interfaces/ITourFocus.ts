import type { TOUR_STEPS } from "../constants/TOUR_STEPS.ts";

/** What a person wants to see in the guided tour: a key of {@link TOUR_STEPS}. */
export type ITourFocus = keyof typeof TOUR_STEPS;
