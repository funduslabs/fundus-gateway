import { z } from "zod";

/** zod twin of `KillSwitchPerson`: a user or service account stopped by a kill switch. */
export const killSwitchPersonSchema = z.discriminatedUnion("type", [
  z.strictObject({
    type: z.literal("user"),
    id: z.string().regex(/^usr_[0-9a-hjkmnp-tv-z]{26}$/u, "Must be a user id."),
  }),
  z.strictObject({
    type: z.literal("service_account"),
    id: z.string().regex(/^sac_[0-9a-hjkmnp-tv-z]{26}$/u, "Must be a service account id."),
  }),
]);
