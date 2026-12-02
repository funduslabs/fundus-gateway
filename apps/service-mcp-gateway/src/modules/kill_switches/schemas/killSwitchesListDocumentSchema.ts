import { z } from "zod";
import { listLinksSchema } from "../../../shared/http/listLinksSchema.ts";
import { killSwitchesSchema } from "./killSwitchesSchema.ts";

/** zod twin of `KillSwitchesListDocument`: a page of kill switches. */
export const killSwitchesListDocumentSchema = z.strictObject({
  data: z.array(killSwitchesSchema),
  links: listLinksSchema,
});
