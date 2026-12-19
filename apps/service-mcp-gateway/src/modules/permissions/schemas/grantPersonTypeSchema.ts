import { z } from "zod";
import { CALLER_TYPES } from "../constants/CALLER_TYPES.ts";

/**
 * The type of a grant's subject other than a team, for reading the
 * `subject_type` column, whose check constraint allows only these and `team`.
 */
export const grantPersonTypeSchema = z.enum(CALLER_TYPES);
