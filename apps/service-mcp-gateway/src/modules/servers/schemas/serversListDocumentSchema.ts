import { z } from "zod";
import { listLinksSchema } from "../../../schemas/listLinksSchema.ts";
import { serversSchema } from "./serversSchema.ts";

/** zod twin of `ServersListDocument`: a page of servers. */
export const serversListDocumentSchema = z.strictObject({
  data: z.array(serversSchema),
  links: listLinksSchema,
});
