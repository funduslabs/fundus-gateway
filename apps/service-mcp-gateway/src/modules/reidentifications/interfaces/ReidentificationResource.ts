import type { z } from "zod";
import type { reidentificationsSchema } from "../schemas/reidentificationsSchema.ts";

/** A `reidentifications` resource object. */
export type ReidentificationResource = z.infer<typeof reidentificationsSchema>;
