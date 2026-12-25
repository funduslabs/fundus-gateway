import type { z } from "zod";
import type { toursSchema } from "../schemas/toursSchema.ts";

/** A `tours` resource object. */
export type ITourResource = z.infer<typeof toursSchema>;
