import type { InferSelectModel } from "drizzle-orm";
import type { killSwitchesSwitch } from "../tables/killSwitchesSwitch.ts";

/** A row of `kill_switches_switch`. */
export interface IKillSwitchRow extends InferSelectModel<typeof killSwitchesSwitch> {}
