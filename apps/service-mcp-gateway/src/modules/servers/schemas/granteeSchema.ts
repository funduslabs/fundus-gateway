import { z } from "zod";

/** Crockford base32 body of a `createId` id. */
const ID_BODY = "[0-9a-hjkmnp-tv-z]{26}";

/** zod twin of `Grantee`: a user, or a team with or without the members of its subteams. */
export const granteeSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("user"),
    id: z.string().regex(new RegExp(`^usr_${ID_BODY}$`, "u"), "Must be a user id."),
  }),
  z.strictObject({
    type: z.literal("team"),
    id: z.string().regex(new RegExp(`^tea_${ID_BODY}$`, "u"), "Must be a team id."),
    includeSubteams: z.boolean().default(false),
  }),
]);
