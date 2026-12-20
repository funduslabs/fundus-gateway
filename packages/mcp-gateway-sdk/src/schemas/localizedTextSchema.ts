import { z } from "zod";
import type { components } from "../generated/v1.ts";

/** A text in English and German. */
export const localizedTextSchema: z.ZodType<components["schemas"]["LocalizedText"]> = z.object({
  en: z.string(),
  de: z.string(),
});
