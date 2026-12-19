import { z } from "zod";
import { killSwitchScopes } from "../../../constants/killSwitchScopes.ts";
import { killSwitchStatuses } from "../../../constants/killSwitchStatuses.ts";
import { personTypes } from "../constants/personTypes.ts";

/** The principal that triggered or released a kill switch. */
const principalSchema = z.strictObject({ type: z.enum(personTypes), id: z.string() });

/** A to-one relationship to a resource of `type`, or `null`. */
function toOptionalOne<TType extends string>(type: TType) {
  return z.strictObject({
    data: z.strictObject({ type: z.literal(type), id: z.string() }).nullable(),
  });
}

/** zod twin of `KillSwitches`: one `kill-switches` resource object. */
export const killSwitchesSchema = z.strictObject({
  type: z.literal("kill-switches"),
  id: z.string(),
  attributes: z.strictObject({
    scope: z.enum(killSwitchScopes),
    person: z.strictObject({ type: z.enum(personTypes), id: z.string() }).nullable(),
    reason: z.string(),
    status: z.enum(killSwitchStatuses),
    triggeredAt: z.iso.datetime({ offset: true }),
    triggeredBy: principalSchema,
    releaseReason: z.string().nullable(),
    releasedAt: z.iso.datetime({ offset: true }).nullable(),
    releasedBy: principalSchema.nullable(),
  }),
  relationships: z.strictObject({
    server: toOptionalOne("servers"),
    tool: toOptionalOne("tools"),
  }),
});
