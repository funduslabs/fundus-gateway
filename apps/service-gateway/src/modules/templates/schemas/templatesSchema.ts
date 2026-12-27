import { z } from "zod";
import { templateObjectSchema } from "../../../schemas/templateObjectSchema.ts";

/** zod twin of `Templates`: one `templates` resource object. */
export const templatesSchema = z.strictObject({
  type: z.literal("templates"),
  id: z.string(),
  attributes: templateObjectSchema.omit({ id: true }),
});
