import { z } from "zod";
import { listLinksSchema } from "../../../shared/http/listLinksSchema.ts";
import { connectionsSchema } from "./connectionsSchema.ts";

/** zod twin of `ConnectionsListDocument`: a page of the caller's connections. */
export const connectionsListDocumentSchema = z.strictObject({
  data: z.array(connectionsSchema),
  links: listLinksSchema,
});
