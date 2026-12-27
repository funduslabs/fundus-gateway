import type { IError, IResult } from "@fundusstack/platform-sdk/core";
import {
  createPseudonymizer,
  createSqlErasureJournal,
  createSqlPseudonymKeys,
  type IPseudonymizer,
} from "@fundusstack/server-sdk/pseudonymization";
import type postgres from "postgres";
import type { IGatewayConfig } from "../interfaces/IGatewayConfig.ts";
import { TENANT_ID_SETTING } from "../constants/TENANT_ID_SETTING.ts";
import type { IDataKeys } from "@fundusstack/server-sdk/secrets";
import { SLUG } from "@fundusstack/mcp-gateway-contracts";
import { ERASURE_JOURNAL_SCHEMA } from "../constants/ERASURE_JOURNAL_SCHEMA.ts";
import { mcpGatewaySchema } from "../tables/mcpGatewaySchema.ts";
import { PSEUDONYM_TABLE_PREFIX } from "../constants/PSEUDONYM_TABLE_PREFIX.ts";

/**
 * The pseudonymisation of the gateway:
 * the mapping tables `audit_pseudonym_*` in `mcp_gateway`, the tenant keys
 * the package generates and stores encrypted with the tenant's data key
 * (`audit_pseudonym_tenant_key`), and the erasure journal in its own database,
 * each of its operations in a transaction of the journal's tenant.
 *
 * @param input - The configuration with the re-identification settings, the journal's pool and the tenant data keys.
 * @returns The pseudonymizer, or the error of a misconfigured key store, journal or pseudonymizer.
 */
export function createGatewayPseudonymizer(input: {
  readonly config: Pick<IGatewayConfig, "platform" | "audit">;
  readonly journalDatabase: postgres.Sql;
  readonly dataKeys: IDataKeys;
}): IResult<IPseudonymizer, IError> {
  const { journalDatabase } = input;
  const tables = { schema: mcpGatewaySchema.schemaName, prefix: PSEUDONYM_TABLE_PREFIX };
  const keys = createSqlPseudonymKeys({ tables, dataKeys: input.dataKeys });
  if (!keys.isOk) return keys;
  const journal = createSqlErasureJournal({
    tables: { schema: ERASURE_JOURNAL_SCHEMA, prefix: PSEUDONYM_TABLE_PREFIX },
    inTenantTransaction: async (tenantId, work) => {
      // Boxed, so that `begin` does not type the outcome as an array of settled promises.
      const done = await journalDatabase.begin(async (transaction) => {
        await transaction`select set_config(${TENANT_ID_SETTING}, ${tenantId}, true)`;
        return {
          outcome: await work({ query: (text, parameters) => transaction.unsafe(text, [...parameters]) }),
        };
      });
      return done.outcome;
    },
  });
  if (!journal.isOk) return journal;
  return createPseudonymizer({
    tables,
    keys: keys.value,
    journal: journal.value,
    slug: SLUG,
    // An approval is revealed within this window or not at all.
    approvalMaxAgeMs: input.config.audit.reidentification.revealWindowHours * 3_600_000,
    // After a restore, no approval given before it is used.
    ...(input.config.audit.reidentification.restoredAt === undefined
      ? {}
      : { approvalsValidFrom: input.config.audit.reidentification.restoredAt }),
  });
}
