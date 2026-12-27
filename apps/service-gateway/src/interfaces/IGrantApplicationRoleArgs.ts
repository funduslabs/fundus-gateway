import type { Sql } from "postgres";

/**
 * A step of the start that runs as the migration role.
 */
export interface IGrantApplicationRoleArgs {
  /** The one connection of the migration role, holding the migration lock. */
  readonly owner: Sql;
  /** Name of the application role that gets its rights. */
  readonly applicationRole: string;
}
