import { z } from "zod";
import { SERVER_APPROVER_COUNTS } from "../constants/SERVER_APPROVER_COUNTS.ts";
import { settingsSchema } from "./settingsSchema.ts";

/** zod twin of `SettingsDocument`: the settings; `getSettings` adds how many people may approve servers. */
export const settingsDocumentSchema = z.strictObject({
  data: settingsSchema,
  meta: z.strictObject({ serverApprovers: z.enum(SERVER_APPROVER_COUNTS) }).optional(),
});
