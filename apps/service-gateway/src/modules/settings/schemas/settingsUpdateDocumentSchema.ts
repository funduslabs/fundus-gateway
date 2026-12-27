import { z } from "zod";

/** zod twin of `SettingsUpdateDocument`: the settings to change; a missing one stays. */
export const settingsUpdateDocumentSchema = z.strictObject({
  data: z.strictObject({
    type: z.literal("settings"),
    id: z.string(),
    attributes: z.strictObject({ isSecondApproverRequired: z.boolean().optional() }),
  }),
});
