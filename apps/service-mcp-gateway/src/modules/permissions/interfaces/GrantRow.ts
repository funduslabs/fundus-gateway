import type { permissionsGrant } from "../tables/permissionsGrant.ts";

/** A row of `permissions_grant`. */
export type GrantRow = typeof permissionsGrant.$inferSelect;
