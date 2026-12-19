import { z } from "zod";
import { ACCESSES } from "../constants/ACCESSES.ts";

/**
 * What a grant gives, for reading the `access` column, whose check
 * constraint holds the same values.
 */
export const grantAccessSchema = z.enum(ACCESSES);
