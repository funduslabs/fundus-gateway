import type { z } from "zod";
import type { settingsSchema } from "../schemas/settingsSchema.ts";

/** A `settings` resource object. */
export type ISettingsResource = z.infer<typeof settingsSchema>;
