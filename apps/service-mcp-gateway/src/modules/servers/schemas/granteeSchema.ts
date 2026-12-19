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
    shouldIncludeSubteams: z.boolean().default(false),
  }),
]);
