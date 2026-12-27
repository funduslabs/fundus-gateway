import { z } from "zod";
import { TOUR_CALLS } from "../constants/TOUR_CALLS.ts";
import { TOUR_STEPS } from "../constants/TOUR_STEPS.ts";
import type { ITourCall } from "../interfaces/ITourCall.ts";
import type { ITourFocus } from "../interfaces/ITourFocus.ts";
import type { ITourStep } from "../interfaces/ITourStep.ts";
import { isStepOfFocus } from "../services/isStepOfFocus.ts";

/** Whether a value is a focus of the tour. */
function isFocus(value: unknown): value is ITourFocus {
  return typeof value === "string" && Object.hasOwn(TOUR_STEPS, value);
}

/** Whether a value is a step of any focus of the tour. */
function isStep(value: unknown): value is ITourStep {
  return Object.values(TOUR_STEPS).some((steps) => steps.some((step) => step === value));
}

/**
 * Where a guided tour stands: its focus, the step and how the person made
 * their own tool call so far. Values of enumerations only, so the event
 * says nothing about who takes the tour.
 */
export const tourDataSchema: z.ZodObject<
  {
    focus: z.ZodCustom<ITourFocus, ITourFocus>;
    step: z.ZodCustom<ITourStep, ITourStep>;
    call: z.ZodType<ITourCall>;
  },
  z.core.$strict
> = z
  .strictObject({
    focus: z.custom<ITourFocus>(isFocus, "must be a focus of the tour."),
    step: z.custom<ITourStep>(isStep, "must be a step of the tour."),
    call: z.enum(TOUR_CALLS),
  })
  .refine(isStepOfFocus, { path: ["step"], message: "must be a step of the focus." });
