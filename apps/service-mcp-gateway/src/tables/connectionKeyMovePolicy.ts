import { sql } from "drizzle-orm";
import { type PgPolicy, pgPolicy } from "drizzle-orm/pg-core";

/**
 * The policy that lets a transaction marked with `app.connection_key_move`
 * read, never write, the rows of every tenant, so the start finds the
 * tenants whose connections it moves to their data keys.
 *
 * @returns The permissive `select` policy `connection_key_move`.
 */
export function connectionKeyMovePolicy(): PgPolicy {
  return pgPolicy("connection_key_move", {
    as: "permissive",
    for: "select",
    using: sql`current_setting('app.connection_key_move', true) = 'on'`,
  });
}
