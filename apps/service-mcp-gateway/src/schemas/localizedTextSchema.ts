import { z } from "zod";

/**
 * A text of the catalog in English and German, the console's languages.
 *
 * @param maxLength - The most characters each language's text may have after trimming.
 * @returns The strict schema of an object with a non-empty `en` and `de` text.
 */
export function localizedTextSchema(
  maxLength: number,
): z.ZodObject<{ en: z.ZodString; de: z.ZodString }, z.core.$strict> {
  return z.strictObject({
    en: z.string().trim().min(1).max(maxLength),
    de: z.string().trim().min(1).max(maxLength),
  });
}
