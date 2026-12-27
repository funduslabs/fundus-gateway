import { z } from "zod";
import { REIDENTIFICATION_STATUSES } from "../constants/REIDENTIFICATION_STATUSES.ts";

/**
 * A status of a re-identification, for reading the `status` column, whose
 * check constraint holds the same values.
 */
export const reidentificationStatusSchema = z.enum(REIDENTIFICATION_STATUSES);
