import { attempt, err, type IError, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { sql } from "drizzle-orm";
import type { IDatabaseContext } from "../interfaces/IDatabaseContext.ts";
import { mcpGatewaySchema } from "../tables/mcpGatewaySchema.ts";

/** The outbox, which every migrated schema has: the application role must reach it. */
const OUTBOX_TABLE = "mcp_gateway.outbox_message";

/**
 * Refuses an application role that row-level security would not hold: one that is, or is a member of, a superuser or a role
 * with `BYPASSRLS`, or that owns or is a member of the owner of a table of
 * the `mcp_gateway` schema. Also refuses one that cannot read and write the
 * migrated outbox, e.g. because `url` and `ownerUrl` name different
 * databases.
 *
 * @param context - The database of the application role to check.
 * @returns Nothing when the role passes, `invalid_config` when it is refused, or `internal` when it cannot be read.
 */
export async function assertApplicationRole(
  context: Pick<IDatabaseContext, "database">,
): Promise<IResult<void, IError>> {
  const read = await attempt(() =>
    context.database.execute<{
      readonly name: string;
      readonly isPrivileged: boolean;
      readonly ownedTables: number;
      readonly canReachOutbox: boolean;
    }>(sql`
    select current_user as "name",
      exists (select 1 from pg_roles where pg_has_role(current_user, oid, 'MEMBER') and (rolsuper or rolbypassrls)) as "isPrivileged",
      (select count(*)::int from pg_tables where schemaname = ${mcpGatewaySchema.schemaName} and pg_has_role(current_user, tableowner, 'MEMBER')) as "ownedTables",
      (to_regclass(${OUTBOX_TABLE}) is not null and has_table_privilege(${OUTBOX_TABLE}, 'select, insert, update, delete')) as "canReachOutbox"`),
  );
  const [role] = read.isOk ? read.value : [];
  if (role === undefined) {
    return err({
      code: "internal",
      detail: "The application role could not be read.",
      cause: read.isOk ? undefined : read.error,
    });
  }
  if (role.isPrivileged || role.ownedTables > 0) {
    return err({
      code: "invalid_config",
      detail: `The application role ${role.name} must not be or belong to a superuser or a role with BYPASSRLS, nor own tables of the mcp_gateway schema; migrate with a separate role in products.mcp-gateway.database.ownerUrl.`,
    });
  }
  if (!role.canReachOutbox) {
    return err({
      code: "invalid_config",
      detail: `The application role ${role.name} cannot use ${OUTBOX_TABLE}; database.url and database.ownerUrl must name the same database.`,
    });
  }
  return ok(undefined);
}
