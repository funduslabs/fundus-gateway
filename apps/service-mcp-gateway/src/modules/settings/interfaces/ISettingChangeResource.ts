import type { z } from "zod";
import type { settingChangesSchema } from "../schemas/settingChangesSchema.ts";

/** A `setting-changes` resource object. */
export type ISettingChangeResource = z.infer<typeof settingChangesSchema>;
