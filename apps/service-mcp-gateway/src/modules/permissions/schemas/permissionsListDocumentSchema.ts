import { z } from "zod";
import { listLinksSchema } from "../../../shared/http/listLinksSchema.ts";
import { permissionsSchema } from "./permissionsSchema.ts";

/** zod twin of `PermissionsListDocument`: a page of grants. */
export const permissionsListDocumentSchema = z.strictObject({
  data: z.array(permissionsSchema),
  links: listLinksSchema,
});
