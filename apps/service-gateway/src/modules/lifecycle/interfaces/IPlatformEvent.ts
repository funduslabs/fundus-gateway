import type { z } from "zod";
import type { platformEventSchema } from "../schemas/platformEventSchema.ts";

/** A verified platform event (`platformEventSchema`). */
export type IPlatformEvent = z.infer<typeof platformEventSchema>;
