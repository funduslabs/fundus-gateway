import { mcpGatewaySchema } from "../tables/mcpGatewaySchema.ts";
import type { OwnerConnectionInput } from "../interfaces/OwnerConnectionInput.ts";
import { migrationsTable } from "../constants/migrationsTable.ts";

/**
 * Tables whose rows the application role may not update: the approvals
 * used for a re-identification are written once (`@fundusstack/pseudonymization`).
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
 */
export async function grantApplicationRole(input: OwnerConnectionInput): Promise<void> {
  const { owner, applicationRole } = input;
  const schemaName = mcpGatewaySchema.schemaName;
  const schema = owner(schemaName);
  const role = owner(applicationRole);
  await owner.begin(async (transaction) => {
    const tables = await transaction<{ name: string }[]>`
      select tablename as name from pg_tables where schemaname = ${schemaName} and tablename <> ${migrationsTable}`;
    await transaction`grant usage on schema ${schema} to ${role}`;
    await transaction`revoke all on ${schema}.${owner(migrationsTable)} from ${role}`;
    for (const table of tables) {
      if (WRITE_ONCE_TABLES.has(table.name)) {
        await transaction`grant select, insert, delete on ${schema}.${owner(table.name)} to ${role}`;
      } else {
        await transaction`grant select, insert, update, delete on ${schema}.${owner(table.name)} to ${role}`;
      }
    }
  });
}
