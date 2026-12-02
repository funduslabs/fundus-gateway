import { z } from "zod";
import { templatesSchema } from "./templatesSchema.ts";

/** zod twin of `TemplatesDocument`: one template. */
export const templatesDocumentSchema = z.strictObject({ data: templatesSchema });
