import type { IPlatformIssuers } from "@fundusstack/server-sdk/http";
import { requestOrigin } from "../constants/requestOrigin.ts";

/**
 * The issuers the gateway accepts: the issuer of a tenant is
 * `<tenant origin>/`, and the gateway knows only the origin the platform
 * proxy forwarded the request from. So a JWT is accepted only on the host of
 * its own tenant; there is no tenancy mode.
 */
export const tenantIssuers: IPlatformIssuers = {
  issuerOf: () => {
    const origin = requestOrigin.getStore();
    return origin === undefined ? undefined : `${origin}/`;
  },
};
