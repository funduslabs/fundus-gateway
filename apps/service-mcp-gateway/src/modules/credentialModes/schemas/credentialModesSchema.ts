import { z } from "zod";
import { CREDENTIAL_MODES } from "../../../constants/CREDENTIAL_MODES.ts";

/** zod twin of `CredentialModes`: one `credential-modes` resource object, a mode the installation offers. */
export const credentialModesSchema = z.strictObject({
  type: z.literal("credential-modes"),
  id: z.enum(CREDENTIAL_MODES),
  /** None: the mode is its id. */
  attributes: z.strictObject({}),
});
