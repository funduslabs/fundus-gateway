import { z } from "zod";
import { listLinksSchema } from "../../../shared/http/listLinksSchema.ts";
import { reidentificationsSchema } from "./reidentificationsSchema.ts";

/** zod twin of `ReidentificationsListDocument`: a page of re-identifications. */
export const reidentificationsListDocumentSchema = z.strictObject({
  data: z.array(reidentificationsSchema),
  links: listLinksSchema,
});
