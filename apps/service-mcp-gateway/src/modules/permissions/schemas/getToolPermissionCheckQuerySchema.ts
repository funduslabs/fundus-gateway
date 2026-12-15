import { z } from "zod";
import { callerTypes } from "../permissionConstants.ts";

/** Query parameters of `getToolPermissionCheck`: the person or agent asked about. */
export const getToolPermissionCheckQuerySchema = z
  .object({
    subjectType: z.enum(callerTypes),
    subjectId: z.string(),
    /** Comma-separated attributes and relationships of `tool-permission-checks` to return. */
    "fields[tool-permission-checks]": z.string().optional(),
  })
  .superRefine((query, context) => {
    const prefix = query.subjectType === "user" ? "usr" : "sac";
    if (!new RegExp(`^${prefix}_[0-9a-hjkmnp-tv-z]{26}$`, "u").test(query.subjectId)) {
      context.addIssue({
        code: "custom",
        path: ["subjectId"],
        message: `Must be the id of a ${query.subjectType}.`,
      });
    }
  });
