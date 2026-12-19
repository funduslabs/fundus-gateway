import type { permissionsGrant } from "../tables/permissionsGrant.ts";

/** A row of `permissions_grant`. */
export type IGrantRow = typeof permissionsGrant.$inferSelect;
