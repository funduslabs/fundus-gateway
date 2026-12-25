import { z } from "zod";
import type { ITourCall } from "../interfaces/ITourCall.ts";
import type { ITourFocus } from "../interfaces/ITourFocus.ts";
import type { ITourStep } from "../interfaces/ITourStep.ts";
import { isStepOfFocus } from "../services/isStepOfFocus.ts";
import { tourDataSchema } from "./tourDataSchema.ts";

/** A started tour: where it stands, and whether the person continued one they had left. */
export const tourStartedDataSchema: z.ZodObject<
  {
    focus: z.ZodCustom<ITourFocus, ITourFocus>;
    step: z.ZodCustom<ITourStep, ITourStep>;
    call: z.ZodType<ITourCall>;
    isContinued: z.ZodBoolean;
  },
  z.core.$strict
> = z
  .strictObject({ ...tourDataSchema.shape, isContinued: z.boolean() })
  .refine(isStepOfFocus, { path: ["step"], message: "must be a step of the focus." });
