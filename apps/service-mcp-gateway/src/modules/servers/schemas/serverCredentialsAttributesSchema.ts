import { z } from "zod";
import { credentialInjections, credentialModes } from "../serverConstants.ts";

/** zod twin of `ServerCredentialsAttributes`: a server's credential configuration as the gateway answers it. */
export const serverCredentialsAttributesSchema = z.strictObject({
  mode: z.enum(credentialModes),
  reference: z.string().nullable(),
  injection: z.enum(credentialInjections).nullable(),
  headerName: z.string().nullable(),
  updatedAt: z.iso.datetime({ offset: true }).nullable(),
});
