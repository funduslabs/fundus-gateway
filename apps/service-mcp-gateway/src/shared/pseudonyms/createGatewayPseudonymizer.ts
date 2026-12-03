import { eventPrefix, eventSource } from "@funduslabs/mcp-gateway-contracts";
import {
  createPseudonymizer,
  createSqlErasureJournal,
  type Pseudonymizer,
} from "@funduslabs/pseudonymization";
import type postgres from "postgres";
import type { GatewayConfig } from "../../config/interfaces/GatewayConfig.ts";
import { tenantIdSetting } from "../database/tenantIdSetting.ts";
import { createPseudonymKeys } from "./createPseudonymKeys.ts";
import { erasureJournalSchema } from "./erasureJournalSchema.ts";
import { mcpGatewaySchema } from "../database/mcpGatewaySchema.ts";
import { pseudonymTablePrefix } from "./pseudonymTablePrefix.ts";

/**
 * The pseudonymisation of the gateway (fundusstack ADR 0013, ADR 0003 §2):
 * the mapping tables `audit_pseudonym_*` in `mcp_gateway`, the tenant keys
 * of `audit.pseudonymKeys`, and the erasure journal in its own database,
 * each of its operations in a transaction of the journal's tenant.
 */
export function createGatewayPseudonymizer(input: {
  readonly config: Pick<GatewayConfig, "platform" | "audit">;
  readonly journalDatabase: postgres.Sql;
}): Pseudonymizer {
  const { journalDatabase } = input;
  return createPseudonymizer({
    tables: { schema: mcpGatewaySchema.schemaName, prefix: pseudonymTablePrefix },
    keys: createPseudonymKeys(input.config),
    journal: createSqlErasureJournal({
      tables: { schema: erasureJournalSchema, prefix: pseudonymTablePrefix },
      inTenantTransaction: async (tenantId, work) =>
        (await journalDatabase.begin(async (transaction) => {
          await transaction`select set_config(${tenantIdSetting}, ${tenantId}, true)`;
          return work({ query: (text, parameters) => transaction.unsafe(text, [...parameters]) });
        })) as Awaited<ReturnType<typeof work>>,
    }),
    eventPrefix,
    source: eventSource,
    // An approval is revealed within this window or not at all (ADR 0003 §3.4).
    approvalMaxAgeMs: input.config.audit.reidentification.revealWindowHours * 3_600_000,
    // After a restore, no approval given before it is used (ADR 0003 §3.4, fundusstack 0013 §5.4).
    ...(input.config.audit.reidentification.restoredAt === undefined
      ? {}
      : { approvalsValidFrom: input.config.audit.reidentification.restoredAt }),
  });
}
