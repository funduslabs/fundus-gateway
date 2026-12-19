import { z } from "zod";
import { credentialInjections } from "../../../constants/credentialInjections.ts";
import { credentialModes } from "../../../constants/credentialModes.ts";
import { serverOAuthAttributesSchema } from "./serverOAuthAttributesSchema.ts";

/** zod twin of `ServerCredentialsAttributes`: a server's credential configuration as the gateway answers it. */
export const serverCredentialsAttributesSchema = z.strictObject({
  mode: z.enum(credentialModes),
  reference: z.string().nullable(),
  secretStored: z.boolean(),
  injection: z.enum(credentialInjections).nullable(),
  headerName: z.string().nullable(),
  oauth: serverOAuthAttributesSchema.nullable(),
  updatedAt: z.iso.datetime({ offset: true }).nullable(),
});
