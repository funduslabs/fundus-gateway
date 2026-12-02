import { z } from "zod";
import { listLinksSchema } from "../../../shared/http/listLinksSchema.ts";
import { virtualServersSchema } from "./virtualServersSchema.ts";

/** zod twin of `VirtualServersListDocument`: a page of virtual servers. */
export const virtualServersListDocumentSchema = z.strictObject({
  data: z.array(virtualServersSchema),
  links: listLinksSchema,
});
