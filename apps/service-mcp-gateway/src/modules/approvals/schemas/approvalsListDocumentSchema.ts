import { z } from "zod";
import { listLinksSchema } from "../../../shared/http/listLinksSchema.ts";
import { approvalsSchema } from "./approvalsSchema.ts";

/** zod twin of `ApprovalsListDocument`: a page of approvals. */
export const approvalsListDocumentSchema = z.strictObject({
  data: z.array(approvalsSchema),
  links: listLinksSchema,
});
