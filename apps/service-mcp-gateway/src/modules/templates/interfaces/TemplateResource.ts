import type { z } from "zod";
import type { templatesSchema } from "../schemas/templatesSchema.ts";

/** A `templates` resource as the gateway answers it. */
export type TemplateResource = z.output<typeof templatesSchema>;
