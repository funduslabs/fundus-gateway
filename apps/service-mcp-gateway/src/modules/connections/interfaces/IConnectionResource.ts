import type { z } from "zod";
import type { connectionsSchema } from "../schemas/connectionsSchema.ts";

/** A `connections` resource object. */
export type IConnectionResource = z.output<typeof connectionsSchema>;
