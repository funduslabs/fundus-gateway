import { z } from "zod";

/** zod twin of `ServerOwner`: the user or team of the platform responsible for a server. */
export const serverOwnerSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("user"),
    id: z.uuidv7("Must be a user id."),
  }),
  z.strictObject({
    type: z.literal("team"),
    id: z.uuidv7("Must be a team id."),
  }),
]);
