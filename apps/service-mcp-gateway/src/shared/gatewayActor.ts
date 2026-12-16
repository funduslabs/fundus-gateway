import { slug } from "@fundusstack/mcp-gateway-contracts";

/** The gateway itself as the actor of an event: what its definition check changes, the closing of a re-identification, retention, erasure and purge. */
export const gatewayActor = { type: "system" } as const;

/**
 * The gateway itself as the actor of what its definition check and the
 * closing of a re-identification ask for or withdraw in `@fundusstack/approvals`,
 * whose requesters and deciders are identified: its own service account,
 * whose id is its slug, as the platform issues the gateway's own tokens.
 */
export const gatewayApprovalActor = { type: "service_account", id: slug } as const;
