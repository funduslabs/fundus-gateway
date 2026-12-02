import type { z } from "zod";
import type { serversSchema } from "../schemas/serversSchema.ts";

/** A `servers` resource object. */
export type ServerResource = z.infer<typeof serversSchema>;
