/** The gateway itself as the actor of an event: what its definition check changes, the closing of a re-identification, retention, erasure and purge. */
export const gatewayActor = { type: "system" } as const;

/**
 * The gateway itself as the actor of what its definition check and the
 * closing of a re-identification ask for or withdraw in `@funduslabs/approvals`,
 * whose actors have an id.
 */
export const gatewayApprovalActor = { type: "system", id: "fundus-mcp-gateway" } as const;
