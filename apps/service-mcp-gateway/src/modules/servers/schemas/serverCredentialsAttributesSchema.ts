import { z } from "zod";
import { CREDENTIAL_INJECTIONS } from "../../../constants/CREDENTIAL_INJECTIONS.ts";
import { CREDENTIAL_MODES } from "../../../constants/CREDENTIAL_MODES.ts";
import { serverOAuthAttributesSchema } from "./serverOAuthAttributesSchema.ts";

/** zod twin of `ServerCredentialsAttributes`: a server's credential configuration as the gateway answers it. */
export const serverCredentialsAttributesSchema = z.strictObject({
  mode: z.enum(CREDENTIAL_MODES),
  reference: z.string().nullable(),
  secretStored: z.boolean(), // oxlint-disable-line fundus/names -- API attribute, renamed with the wire names (FUN-262)
  injection: z.enum(CREDENTIAL_INJECTIONS).nullable(),
  headerName: z.string().nullable(),
  oauth: serverOAuthAttributesSchema.nullable(),
  updatedAt: z.iso.datetime({ offset: true }).nullable(),
});
