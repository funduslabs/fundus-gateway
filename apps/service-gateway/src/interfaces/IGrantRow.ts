import type { InferSelectModel } from "drizzle-orm";
import type { permissionsGrant } from "../tables/permissionsGrant.ts";

/** A row of `permissions_grant`. */
export interface IGrantRow extends InferSelectModel<typeof permissionsGrant> {}
