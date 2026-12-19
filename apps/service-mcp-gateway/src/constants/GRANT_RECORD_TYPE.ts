/**
 * The type under which a revocation is queued in the outbox
 * (`permissions/grant:<id>`): its ZedToken store deletes the grant once
 * SpiceDB confirmed the deletion.
 */
export const GRANT_RECORD_TYPE = "permissions/grant";
