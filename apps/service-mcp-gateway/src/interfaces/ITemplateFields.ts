import type { z } from "zod";
import type { templateObjectSchema } from "../schemas/templateObjectSchema.ts";

/** A catalog template as its fields read it, before the rules across its parts. */
export type ITemplateFields = z.infer<typeof templateObjectSchema>;
