import { z } from "zod";
import { ACCESSES } from "../constants/ACCESSES.ts";
import { GRANT_STATUSES } from "../constants/GRANT_STATUSES.ts";
import { permissionSubjectSchema } from "./permissionSubjectSchema.ts";

/** A to-one relationship to a resource of `type`. */
function toOne<TType extends string>(type: TType) {
  return z.strictObject({ data: z.strictObject({ type: z.literal(type), id: z.string() }) });
}

/** zod twin of `Permissions`: one `permissions` resource object, a grant. */
export const permissionsSchema = z.strictObject({
  type: z.literal("permissions"),
  id: z.string(),
  attributes: z.strictObject({
    access: z.enum(ACCESSES),
    subject: permissionSubjectSchema,
    status: z.enum(GRANT_STATUSES),
    createdAt: z.iso.datetime({ offset: true }),
  }),
  relationships: z.strictObject({
    server: toOne("servers"),
    tool: z.strictObject({
      data: z.strictObject({ type: z.literal("tools"), id: z.string() }).nullable(),
    }),
  }),
});
