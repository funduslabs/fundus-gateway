import type { IError, IResult } from "@fundusstack/core";
import {
  createPseudonymizer,
  createSqlErasureJournal,
  createSqlPseudonymKeys,
  type Pseudonymizer,
} from "@fundusstack/pseudonymization";
import type postgres from "postgres";
import type { GatewayConfig } from "../../config/interfaces/GatewayConfig.ts";
import { tenantIdSetting } from "../database/tenantIdSetting.ts";
import type { DataKeys } from "@fundusstack/secrets";
import { slug } from "@fundusstack/mcp-gateway-contracts";
import { erasureJournalSchema } from "./erasureJournalSchema.ts";
import { mcpGatewaySchema } from "../database/mcpGatewaySchema.ts";
import { pseudonymTablePrefix } from "./pseudonymTablePrefix.ts";

/**
 * The pseudonymisation of the gateway:
 * the mapping tables `audit_pseudonym_*` in `mcp_gateway`, the tenant keys
 * the package generates and stores encrypted with the tenant's data key
 * (`audit_pseudonym_tenant_key`), and the erasure journal in its own database,
 * each of its operations in a transaction of the journal's tenant.
 */
export function createGatewayPseudonymizer(input: {
  readonly config: Pick<GatewayConfig, "platform" | "audit">;
  readonly journalDatabase: postgres.Sql;
  readonly dataKeys: DataKeys;
}): IResult<Pseudonymizer, IError> {
  const { journalDatabase } = input;
  const tables = { schema: mcpGatewaySchema.schemaName, prefix: pseudonymTablePrefix };
  const keys = createSqlPseudonymKeys({ tables, dataKeys: input.dataKeys });
  if (!keys.isOk) return keys;
  const journal = createSqlErasureJournal({
    tables: { schema: erasureJournalSchema, prefix: pseudonymTablePrefix },
    inTenantTransaction: async (tenantId, work) =>
      (await journalDatabase.begin(async (transaction) => {
        await transaction`select set_config(${tenantIdSetting}, ${tenantId}, true)`;
        return work({ query: (text, parameters) => transaction.unsafe(text, [...parameters]) });
      })) as Awaited<ReturnType<typeof work>>,
  });
  if (!journal.isOk) return journal;
  return createPseudonymizer({
    tables,
    keys: keys.value,
    journal: journal.value,
    slug,
    // An approval is revealed within this window or not at all.
    approvalMaxAgeMs: input.config.audit.reidentification.revealWindowHours * 3_600_000,
    // After a restore, no approval given before it is used.
    ...(input.config.audit.reidentification.restoredAt === undefined
      ? {}
      : { approvalsValidFrom: input.config.audit.reidentification.restoredAt }),
  });
}
