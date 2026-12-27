import { z } from "zod";
import { countSchema } from "./countSchema.ts";

/**
 * A person deleted in the platform was erased (`platform.user.deleted`):
 * counts only, never the user id or the pseudonym, which would pair the
 * pseudonym with the deletion the platform names.
 */
export const personErasedDataSchema: z.ZodObject<
  {
    grantCount: z.ZodInt;
    killSwitchCount: z.ZodInt;
    connectionCount: z.ZodInt;
    reidentificationCount: z.ZodInt;
  },
  z.core.$strict
> = z.strictObject({
  grantCount: countSchema,
  killSwitchCount: countSchema,
  connectionCount: countSchema,
  reidentificationCount: countSchema,
});
