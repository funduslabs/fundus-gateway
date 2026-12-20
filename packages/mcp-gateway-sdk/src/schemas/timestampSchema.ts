import { z } from "zod";

/** A timestamp of an answer: a string that `Date.parse` reads. */
export const timestampSchema: z.ZodType<string> = z
  .string()
  .refine((value) => !Number.isNaN(Date.parse(value)), "Must be a timestamp.");
