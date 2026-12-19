import { z } from "zod";

/** zod twin of `Grantee`: a user, or a team with or without the members of its subteams. */
export const granteeSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("user"),
    id: z.uuidv7("Must be a user id."),
  }),
  z.strictObject({
    type: z.literal("team"),
    id: z.uuidv7("Must be a team id."),
    includeSubteams: z.boolean().default(false), // oxlint-disable-line fundus/names -- API attribute, renamed with the wire names (FUN-262)
  }),
]);
