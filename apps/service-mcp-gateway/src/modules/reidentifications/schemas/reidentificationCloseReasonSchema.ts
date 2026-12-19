import { z } from "zod";
import { REIDENTIFICATION_CLOSE_REASONS } from "../constants/REIDENTIFICATION_CLOSE_REASONS.ts";

/**
 * Why a re-identification was closed, for reading the `close_reason`
 * column, whose check constraint holds the same values.
 */
export const reidentificationCloseReasonSchema = z.enum(REIDENTIFICATION_CLOSE_REASONS);
