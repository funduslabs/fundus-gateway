import { durationSchema } from "@fundusstack/server-sdk/config";
import { z } from "zod";

/** A duration a Node.js timer can hold: at least 1 ms and at most about 24.8 days. */
export const timerDurationSchema = durationSchema.pipe(
  z
    .number()
    .int()
    .min(1, "Must be at least 1ms.")
    .max(2 ** 31 - 1, "Must be at most 24d."),
);
