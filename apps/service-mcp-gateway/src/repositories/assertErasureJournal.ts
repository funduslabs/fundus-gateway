import { attempt, err, type IError, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type postgres from "postgres";
import { mcpGatewaySchema } from "../tables/mcpGatewaySchema.ts";
import { ERASURE_JOURNAL_SCHEMA } from "../constants/ERASURE_JOURNAL_SCHEMA.ts";
import type { IJournalIdentity } from "../interfaces/IJournalIdentity.ts";
import type { IErasureJournalRole } from "../interfaces/IErasureJournalRole.ts";
import { PSEUDONYM_TABLE_PREFIX } from "../constants/PSEUDONYM_TABLE_PREFIX.ts";

/** The one policy the journal's table must have: rows of the transaction's tenant only. */
const TENANT_POLICY = "(tenant_id = current_setting('app.tenant_id'::text, true))";

/**
 * Reads the application role's view of the journal.
 *
 * @param journal - The journal's connection pool of the application role.
 * @param table - The journal table's qualified name.
 * @returns The rows of the role (one), or the failure of the query.
 */
function readJournalRole(journal: postgres.Sql, table: string) {
  return attempt(
    () =>
      journal<IErasureJournalRole[]>`
    select current_user as "name", current_database() as "database",
      to_regclass(${table})::oid::int8::text as "table",
      exists (select 1 from pg_roles where pg_has_role(current_user, oid, 'MEMBER') and (rolsuper or rolbypassrls)) as "isPrivileged",
      to_regnamespace(${mcpGatewaySchema.schemaName}) is not null as "isInGatewayDatabase",
      coalesce((select pg_has_role(current_user, relowner, 'MEMBER') from pg_class where oid = to_regclass(${table})), false) as "isTableOwner",
      coalesce(has_table_privilege(to_regclass(${table}), 'select'), false) as "canSelect",
      coalesce(has_table_privilege(to_regclass(${table}), 'insert'), false) as "canInsert",
      coalesce(has_table_privilege(to_regclass(${table}), 'delete'), false) as "canDelete",
      coalesce((select relrowsecurity from pg_class where oid = to_regclass(${table})), false) as "isEnabled",
      coalesce((select relforcerowsecurity from pg_class where oid = to_regclass(${table})), false) as "isForced",
      array(select pg_get_expr(polqual, polrelid) || ' / ' || coalesce(pg_get_expr(polwithcheck, polrelid), '')
        from pg_policy where polrelid = to_regclass(${table})) as "policies"`,
  );
}

/**
 * Why the journal is refused, the first check that fails.
 *
 * @param found - The application role's view of the journal.
 * @param migrated - The database and table the migration role created the journal in.
 * @param table - The journal table's qualified name.
 * @returns The detail of the refusal, or `undefined` when the journal passes.
 */
function refusalOf(
  found: IErasureJournalRole,
  migrated: IJournalIdentity,
  table: string,
): string | undefined {
  const checks = [
    {
      isRefused: found.isInGatewayDatabase,
      detail:
        "The erasure journal must be a database of its own, not the gateway's: set products.mcp-gateway.audit.erasureJournal to another database, kept out of the gateway's backups.",
    },
    {
      isRefused: found.database !== migrated.database || found.table !== migrated.table,
      detail:
        "products.mcp-gateway.audit.erasureJournal.url and ownerUrl must name the same database: the application role does not reach the journal the migration role created.",
    },
    {
      isRefused: found.isPrivileged || found.isTableOwner,
      detail: `The erasure journal's application role ${found.name} must not be or belong to a superuser or a role with BYPASSRLS, nor own the journal; use a separate role in audit.erasureJournal.ownerUrl.`,
    },
    {
      isRefused: !found.canSelect || !found.canInsert || !found.canDelete,
      detail: `The erasure journal's application role ${found.name} cannot read, add and delete entries of ${table}.`,
    },
    {
      isRefused:
        !found.isEnabled ||
        !found.isForced ||
        found.policies.join(",") !== `${TENANT_POLICY} / ${TENANT_POLICY}`,
      detail: `${table} must enable and force row-level security with only its tenant policy.`,
    },
  ];
  return checks.find((check) => check.isRefused)?.detail;
}

/**
 * Refuses an erasure journal that would not fence erased users after a
 * restore of the gateway's database: one in the gateway's own database (it holds the schema
 * `mcp_gateway`); one the application role reaches in another database or
 * table than the migration role migrated (`url` and `ownerUrl` disagree);
 * an application role that is or belongs to a superuser or a `BYPASSRLS`
 * role, owns the table, or lacks any of `select`, `insert` and `delete` on
 * it; and a table without enabled and forced row-level security whose only
 * policy binds rows to the transaction's tenant. Runs at start, after the
 * journal's migration; the service is not ready until it passed.
 *
 * @param journal - The journal's connection pool of the application role.
 * @param migrated - The database and table the migration role created the journal in.
 * @returns Nothing when the journal passes, `invalid_config` when it is refused, or `internal` when it cannot be read.
 */
export async function assertErasureJournal(
  journal: postgres.Sql,
  migrated: IJournalIdentity,
): Promise<IResult<void, IError>> {
  const table = `${ERASURE_JOURNAL_SCHEMA}.${PSEUDONYM_TABLE_PREFIX}_erasure`;
  const read = await readJournalRole(journal, table);
  const [found] = read.isOk ? read.value : [];
  if (found === undefined) {
    return err({
      code: "internal",
      detail: "The erasure journal's role could not be read.",
      cause: read.isOk ? undefined : read.error,
    });
  }
  const refusal = refusalOf(found, migrated, table);
  if (refusal !== undefined) return err({ code: "invalid_config", detail: refusal });
  return ok(undefined);
}
