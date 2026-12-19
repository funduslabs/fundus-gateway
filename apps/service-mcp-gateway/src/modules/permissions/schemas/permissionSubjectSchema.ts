import { z } from "zod";
import { platformIdSchema } from "./platformIdSchema.ts";

/**
 * zod twin of `PermissionSubject`: who receives a grant. A
 * team grant reaches the team's direct members, or with `shouldIncludeSubteams`
 * the members of its subteams at any depth too.
 */
export const permissionSubjectSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("user"),
    id: platformIdSchema("a user id"),
    shouldIncludeSubteams: z.literal(false).default(false),
  }),
  z.strictObject({
    type: z.literal("service_account"),
    id: platformIdSchema("a service account id"),
    shouldIncludeSubteams: z.literal(false).default(false),
  }),
  z.strictObject({
    type: z.literal("team"),
    id: platformIdSchema("a team id"),
    shouldIncludeSubteams: z.boolean().default(false),
  }),
]);
