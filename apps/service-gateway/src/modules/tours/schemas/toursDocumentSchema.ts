import { z } from "zod";
import { toursSchema } from "./toursSchema.ts";

/** zod twin of `ToursDocument`: how far the caller got in the guided tour. */
export const toursDocumentSchema = z.strictObject({ data: toursSchema });
