import { z } from "zod";
import { KILL_SWITCH_SCOPES } from "../../../constants/KILL_SWITCH_SCOPES.ts";

/**
 * What a kill switch stops, for reading the `scope` column, whose check
 * constraint holds the same values.
 */
export const killSwitchScopeSchema = z.enum(KILL_SWITCH_SCOPES);
