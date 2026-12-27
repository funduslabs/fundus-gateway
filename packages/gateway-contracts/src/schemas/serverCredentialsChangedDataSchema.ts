import { z } from "zod";
import { resourceIdSchema } from "./resourceIdSchema.ts";

/** A server whose credentials changed: how it is reached from now on. */
export const serverCredentialsChangedDataSchema: z.ZodObject<
  {
    serverId: z.ZodUUID;
    credentialKind: z.ZodEnum<{ none: "none"; personal: "personal"; shared: "shared" }>;
  },
  z.core.$strict
> = z.strictObject({
  serverId: resourceIdSchema(),
  /** How the target system is reached from now on; never a secret or a reference to one. */
  credentialKind: z.enum(["personal", "shared", "none"]),
});
