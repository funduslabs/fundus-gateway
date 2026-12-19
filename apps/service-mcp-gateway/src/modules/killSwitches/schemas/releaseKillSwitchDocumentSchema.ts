import { z } from "zod";
import { killSwitchReasonSchema } from "./killSwitchReasonSchema.ts";

/** zod twin of `ReleaseKillSwitchDocument`: the body of `releaseKillSwitch`; a release needs a reason. */
export const releaseKillSwitchDocumentSchema = z.strictObject({
  meta: z.strictObject({ reason: killSwitchReasonSchema }),
});
