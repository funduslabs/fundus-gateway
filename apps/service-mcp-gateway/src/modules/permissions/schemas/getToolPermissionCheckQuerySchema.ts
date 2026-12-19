import { z } from "zod";
import { CALLER_TYPES } from "../constants/CALLER_TYPES.ts";

/** Query parameters of `getToolPermissionCheck`: the person or agent asked about. */
export const getToolPermissionCheckQuerySchema = z
  .object({
    subjectType: z.enum(CALLER_TYPES),
    subjectId: z.string(),
    /** Comma-separated attributes and relationships of `tool-permission-checks` to return. */
    "fields[tool-permission-checks]": z.string().optional(),
  })
  .superRefine((query, context) => {
    if (!z.uuidv7().safeParse(query.subjectId).success) {
      context.addIssue({
        code: "custom",
        path: ["subjectId"],
        message: `Must be the id of a ${query.subjectType}.`,
      });
    }
  });
