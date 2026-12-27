import { z } from "zod";
import { TOUR_STATUSES } from "../constants/TOUR_STATUSES.ts";
import { tourPlaceSchema } from "./tourPlaceSchema.ts";

/** zod twin of `Tours`: the one `tours` resource object of a person, whose id is the person's. */
export const toursSchema = z.strictObject({
  type: z.literal("tours"),
  id: z.string(),
  attributes: z.strictObject({
    status: z.enum(TOUR_STATUSES),
    focus: tourPlaceSchema.shape.focus.nullable(),
    step: tourPlaceSchema.shape.step.nullable(),
    call: tourPlaceSchema.shape.call,
  }),
});
