import { z } from "zod";

/** A kill switch id, `ksw_…`. */
export const killSwitchIdSchema = z
  .string()
  .regex(/^ksw_[0-9a-hjkmnp-tv-z]{26}$/u, "Must be a kill switch id.");
