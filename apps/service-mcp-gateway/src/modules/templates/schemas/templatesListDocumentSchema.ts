import { z } from "zod";
import { listLinksSchema } from "../../../shared/http/listLinksSchema.ts";
import { templatesSchema } from "./templatesSchema.ts";

/** zod twin of `TemplatesListDocument`: the whole catalog. */
export const templatesListDocumentSchema = z.strictObject({
  data: z.array(templatesSchema),
  links: listLinksSchema,
});
