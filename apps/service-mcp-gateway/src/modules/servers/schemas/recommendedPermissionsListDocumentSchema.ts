import { z } from "zod";
import { listLinksSchema } from "../../../shared/http/listLinksSchema.ts";
import { recommendedPermissionsSchema } from "./recommendedPermissionsSchema.ts";

/** zod twin of `RecommendedPermissionsListDocument`: every recommendation of a server's template. */
export const recommendedPermissionsListDocumentSchema = z.strictObject({
  data: z.array(recommendedPermissionsSchema),
  links: listLinksSchema,
});
