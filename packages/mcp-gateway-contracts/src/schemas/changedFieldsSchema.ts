import { z } from "zod";

/** zod schema of the names of the changed attributes of a resource, never their values. */
export const changedFieldsSchema: z.ZodArray<z.ZodString> = z
  .array(z.string().regex(/^[a-z][A-Za-z0-9]{0,63}$/u, "must be an attribute name."))
  .min(1);
