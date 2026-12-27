import { mcpGatewaySchema } from "../tables/mcpGatewaySchema.ts";
import type { IGrantApplicationRoleArgs } from "../interfaces/IGrantApplicationRoleArgs.ts";
import { MIGRATIONS_TABLE } from "../constants/MIGRATIONS_TABLE.ts";

/**
 * Tables whose rows the application role may not update: the approvals
 * used for a re-identification are written once (`@fundusstack/server-sdk/pseudonymization`).
 */
const WRITE_ONCE_TABLES: ReadonlySet<string> = new Set(["audit_pseudonym_reidentification"]);

/**
 * Gives the application role what it needs and nothing more: use of the
 * `mcp_gateway` schema and reading and writing rows of its tables, but no
 * ownership (so row-level security applies) and no access to the migration
 * records. Every table but the migration records is granted by name, in one
 * transaction with the revoke, so no failure leaves the records writable.
 * Write-once tables get no `update`.
 * Runs after every migration, so new tables are covered.
 *
 * @param input - The migration role's connection and the name of the application role.
 */
export async function grantApplicationRole(input: IGrantApplicationRoleArgs): Promise<void> {
  const { owner, applicationRole } = input;
  const schemaName = mcpGatewaySchema.schemaName;
  const schema = owner(schemaName);
  const role = owner(applicationRole);
  await owner.begin(async (transaction) => {
    const tables = await transaction<{ name: string }[]>`
      select tablename as name from pg_tables where schemaname = ${schemaName} and tablename <> ${MIGRATIONS_TABLE}`;
    await transaction`grant usage on schema ${schema} to ${role}`;
    await transaction`revoke all on ${schema}.${owner(MIGRATIONS_TABLE)} from ${role}`;
    for (const table of tables) {
      if (WRITE_ONCE_TABLES.has(table.name)) {
        await transaction`grant select, insert, delete on ${schema}.${owner(table.name)} to ${role}`;
      } else {
        await transaction`grant select, insert, update, delete on ${schema}.${owner(table.name)} to ${role}`;
      }
    }
  });
}
