import { z } from "zod";
import { settingValueSchema } from "./settingValueSchema.ts";

/** zod twin of `SettingChanges`: one `setting-changes` resource object. */
export const settingChangesSchema = z.strictObject({
  type: z.literal("setting-changes"),
  id: z.string(),
  attributes: z.strictObject({
    setting: z.enum(["isSecondApproverRequired"]),
    previousValue: settingValueSchema,
    newValue: settingValueSchema,
    changedBy: z.strictObject({ type: z.enum(["user", "service_account"]), id: z.string() }),
    changedAt: z.iso.datetime({ offset: true }),
  }),
});
