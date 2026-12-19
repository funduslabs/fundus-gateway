import type { z } from "zod";

/** The issue of a definition change whose hash does not match the change ({@link hashMatchesChange}). */
export const HASH_RULE: z.core.$ZodCustomParams = {
  message: "is required unless the definition was removed, and absent then.",
  path: ["definitionHash"],
};
