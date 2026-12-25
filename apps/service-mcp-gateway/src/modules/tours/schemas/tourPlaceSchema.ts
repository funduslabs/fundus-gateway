import { TOUR_CALLS, TOUR_STEPS, type ITourFocus, type ITourStep } from "@fundusstack/mcp-gateway-contracts";
import { z } from "zod";

/** The members that say where in a tour somebody is, each one of the contracts' values. */
export const tourPlaceSchema = z.strictObject({
  focus: z.custom<ITourFocus>(
    (value) => typeof value === "string" && Object.hasOwn(TOUR_STEPS, value),
    "Must be a focus of the tour.",
  ),
  step: z.custom<ITourStep>(
    (value) => Object.values(TOUR_STEPS).some((steps) => steps.some((step) => step === value)),
    "Must be a step of the tour.",
  ),
  call: z.enum(TOUR_CALLS),
});
