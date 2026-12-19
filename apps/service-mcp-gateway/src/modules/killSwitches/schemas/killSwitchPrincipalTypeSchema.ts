import { z } from "zod";
import { PERSON_TYPES } from "../constants/PERSON_TYPES.ts";

/**
 * The type of the person a kill switch stops, or of the principal that
 * triggered or released it, for reading the `person_type`,
 * `triggered_by_type` and `released_by_type` columns, which only callers'
 * principals fill.
 */
export const killSwitchPrincipalTypeSchema = z.enum(PERSON_TYPES);
