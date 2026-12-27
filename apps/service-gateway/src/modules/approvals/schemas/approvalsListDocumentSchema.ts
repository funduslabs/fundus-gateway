import { z } from "zod";
import { listLinksSchema } from "../../../schemas/listLinksSchema.ts";
import { approvalsSchema } from "../../../schemas/approvalsSchema.ts";

/** zod twin of `ApprovalsListDocument`: a page of approvals. */
export const approvalsListDocumentSchema = z.strictObject({
  data: z.array(approvalsSchema),
  links: listLinksSchema,
});
