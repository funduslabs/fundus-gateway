/**
 * Where a grant stands: `active`, or `revoking` from the revocation until
 * SpiceDB confirmed the deletion of its relationship.
 */
export const grantStatuses = ["active", "revoking"] as const;
