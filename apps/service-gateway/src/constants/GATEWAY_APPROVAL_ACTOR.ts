import { SLUG } from "@fundusstack/gateway-sdk/contracts";

/**
 * The gateway itself as the actor of what its definition check and the
 * closing of a re-identification ask for or withdraw in `@fundusstack/server-sdk/approvals`,
 * whose requesters and deciders are identified: its own service account,
 * whose id is its slug, as the platform issues the gateway's own tokens.
 */
export const GATEWAY_APPROVAL_ACTOR = { type: "service_account", id: SLUG } as const;
