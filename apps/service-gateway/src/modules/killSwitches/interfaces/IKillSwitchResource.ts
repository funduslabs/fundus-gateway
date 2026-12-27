import type { z } from "zod";
import type { killSwitchesSchema } from "../schemas/killSwitchesSchema.ts";

/** A `kill-switches` resource object. */
export type IKillSwitchResource = z.infer<typeof killSwitchesSchema>;
