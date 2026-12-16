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
 * The pseudonymisation of the gateway:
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
    // Required by @funduslabs/pseudonymization 0.1 for an event of its own, which the gateway does
    // not send: it emits mcp-gateway.pseudonym.reidentified itself (FUN-279).
    eventPrefix: "mcp_gateway",
    source: "fundus-mcp-gateway",
    // An approval is revealed within this window or not at all.
    approvalMaxAgeMs: input.config.audit.reidentification.revealWindowHours * 3_600_000,
    // After a restore, no approval given before it is used.
    ...(input.config.audit.reidentification.restoredAt === undefined
      ? {}
      : { approvalsValidFrom: input.config.audit.reidentification.restoredAt }),
  });
}
