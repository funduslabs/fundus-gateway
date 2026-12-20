import { z } from "zod";
import { listLinksSchema } from "../../../schemas/listLinksSchema.ts";
import { credentialModesSchema } from "./credentialModesSchema.ts";

/** zod twin of `CredentialModesListDocument`: the credential modes the installation offers. */
export const credentialModesListDocumentSchema = z.strictObject({
  data: z.array(credentialModesSchema),
  links: listLinksSchema,
});
