import { z } from "zod";

/** zod twin of `ConnectionAuthorizationsAttributes`: a started authorization at a target system. */
export const connectionAuthorizationsAttributesSchema = z.strictObject({
  serverId: z.string(),
  authorizationUrl: z.string(),
  expiresAt: z.iso.datetime({ offset: true }),
});
