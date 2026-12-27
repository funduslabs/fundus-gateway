import type { z } from "zod";
import type { serverCredentialsSchema } from "../schemas/serverCredentialsSchema.ts";

/** A `server-credentials` resource object. */
export type IServerCredentialsResource = z.infer<typeof serverCredentialsSchema>;
