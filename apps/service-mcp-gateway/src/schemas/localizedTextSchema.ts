import { z } from "zod";

/** A text of the catalog in English and German, the console's languages. */
export function localizedTextSchema(
  maxLength: number,
): z.ZodObject<{ en: z.ZodString; de: z.ZodString }, z.core.$strict> {
  return z.strictObject({
    en: z.string().trim().min(1).max(maxLength),
    de: z.string().trim().min(1).max(maxLength),
  });
}
