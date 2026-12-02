import { z } from "zod";
import { prefixedIdSchema } from "./idSchemas.ts";

/**
 * zod twin of `PermissionSubject`: who receives a grant (ADR 0001 §5). A
 * team grant reaches the team's direct members, or with `includeSubteams`
 * the members of its subteams at any depth too.
 */
export const permissionSubjectSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("user"),
    id: prefixedIdSchema("usr", "a user id"),
    includeSubteams: z.literal(false).default(false),
  }),
  z.strictObject({
    type: z.literal("service_account"),
    id: prefixedIdSchema("sac", "a service account id"),
    includeSubteams: z.literal(false).default(false),
  }),
  z.strictObject({
    type: z.literal("team"),
    id: prefixedIdSchema("tea", "a team id"),
    includeSubteams: z.boolean().default(false),
  }),
]);
