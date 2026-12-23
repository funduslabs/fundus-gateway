import { z } from "zod";
import { listLinksSchema } from "../../../schemas/listLinksSchema.ts";
import { settingChangesSchema } from "./settingChangesSchema.ts";

/** zod twin of `SettingChangesListDocument`: a page of changed settings. */
export const settingChangesListDocumentSchema = z.strictObject({
  data: z.array(settingChangesSchema),
  links: listLinksSchema,
});
