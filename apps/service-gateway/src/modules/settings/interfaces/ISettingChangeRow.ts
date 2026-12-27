import type { InferSelectModel } from "drizzle-orm";
import type { settingsChange } from "../../../tables/settingsChange.ts";

/** A row of `settings_change`: one changed setting. */
export interface ISettingChangeRow extends InferSelectModel<typeof settingsChange> {}
