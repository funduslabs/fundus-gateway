import { z } from "zod";
import { serverCredentialsSchema } from "./serverCredentialsSchema.ts";

/** zod twin of `ServerCredentialsDocument`: a server's credential configuration. */
export const serverCredentialsDocumentSchema = z.strictObject({ data: serverCredentialsSchema });
