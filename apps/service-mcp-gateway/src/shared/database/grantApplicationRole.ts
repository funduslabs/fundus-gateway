import type { OwnerConnectionInput } from "./interfaces/OwnerConnectionInput.ts";
import { migrationsTable } from "./migrationsTable.ts";
import { mcpGatewaySchema } from "./mcpGatewaySchema.ts";

/**
 * Gives the application role what it needs and nothing more: use of the
 * `mcp_gateway` schema and reading and writing rows of its tables, but no
 * ownership (so row-level security applies) and no access to the migration
 * records. Runs after every migration, so new tables are covered.
 */
export async function grantApplicationRole(input: OwnerConnectionInput): Promise<void> {
  const { owner, applicationRole } = input;
  const schema = owner(mcpGatewaySchema.schemaName);
  const role = owner(applicationRole);
  await owner`grant usage on schema ${schema} to ${role}`;
  await owner`grant select, insert, update, delete on all tables in schema ${schema} to ${role}`;
  await owner`revoke all on ${schema}.${owner(migrationsTable)} from ${role}`;
}
