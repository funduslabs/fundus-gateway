import type { z } from "zod";
import type { serversSchema } from "../schemas/serversSchema.ts";

/** A `servers` resource object. */
export type IServerResource = z.infer<typeof serversSchema>;
