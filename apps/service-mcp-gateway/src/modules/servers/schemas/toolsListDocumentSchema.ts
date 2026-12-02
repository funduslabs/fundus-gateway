import { z } from "zod";
import { listLinksSchema } from "../../../shared/http/listLinksSchema.ts";
import { toolsSchema } from "./toolsSchema.ts";

/** zod twin of `ToolsListDocument`: a page of the tools of a server. */
export const toolsListDocumentSchema = z.strictObject({
  data: z.array(toolsSchema),
  links: listLinksSchema,
});
