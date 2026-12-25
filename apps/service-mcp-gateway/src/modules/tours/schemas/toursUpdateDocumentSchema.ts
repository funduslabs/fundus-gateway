import { isStepOfFocus } from "@fundusstack/mcp-gateway-contracts";
import { z } from "zod";
import { tourPlaceSchema } from "./tourPlaceSchema.ts";

/** zod twin of `ToursUpdateDocument`: where the caller stands from now on, always as a whole. */
export const toursUpdateDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("tours"),
    id: z.string(),
    attributes: z
      .strictObject({ status: z.enum(["running", "left", "finished"]), ...tourPlaceSchema.shape })
      .refine(isStepOfFocus, { path: ["step"], message: "Must be a step of the focus." }),
  }),
});
