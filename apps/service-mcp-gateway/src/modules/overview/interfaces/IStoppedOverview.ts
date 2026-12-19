import type { z } from "zod";
import type { stoppedOverviewAttributesSchema } from "../schemas/stoppedOverviewAttributesSchema.ts";

/** The attributes of the `stopped-overviews` document. */
export type IStoppedOverview = z.infer<typeof stoppedOverviewAttributesSchema>;
