import { type PollingWorker, startPollingWorker } from "@funduslabs/events-server";
import { sql } from "drizzle-orm";
import { withAuditSweeperTransaction } from "../../../shared/database/withAuditSweeperTransaction.ts";
import { withBackgroundTenantTransaction } from "../../../shared/database/withBackgroundTenantTransaction.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { callEventOf } from "../mappers/callEventOf.ts";
import { deleteInFlight } from "../repositories/deleteInFlight.ts";
import { findStaleCallRecords } from "../repositories/findStaleCallRecords.ts";
import { finishAuditRecord } from "../repositories/finishAuditRecord.ts";
import { auditRecord } from "../tables/auditRecord.ts";

/**
 * Starts this replica's audit sweeper (ADR 0002 §8.5, ADR 0022 §1): every
 * `audit.sweeper.poll` it reads the deadlines of `in_flight` records of
 * every tenant (`audit_in_flight`, ids and times only) and finalises each
 * record past its deadline as `unknown` with its one event, in its tenant's
 * transaction (its call's final write was lost: a crash, a failed commit).
 * The update is conditional on the record still being `in_flight`, so a
 * call that finishes meanwhile, or another replica's sweeper, wins without
 * a second event. A record that fails is logged and left for the next
 * round; the others go on.
 */
export function startAuditSweeper(context: ApplicationContext): PollingWorker {
  const { poll, batchSize } = context.config.audit.sweeper;
  return startPollingWorker({
    runRound: async () => {
      const stale = await withAuditSweeperTransaction(context, (database) =>
        findStaleCallRecords(database, { limit: batchSize }),
      );
      let failed = 0;
      for (const record of stale) {
        try {
          await withBackgroundTenantTransaction(context, {
            tenantId: record.tenantId,
            work: async (transaction) => {
              const row = await finishAuditRecord(transaction, record.id, {
                finishedAt: sql`now()`,
                outcome: "unknown",
                // Capped at the column's range, so a record lost for weeks is finalised too.
                durationMs: sql`least(2147483647, greatest(0, floor(extract(epoch from (now() - ${auditRecord.startedAt})) * 1000)))::int`,
              });
              await deleteInFlight(transaction, record.id);
              if (row === undefined) return;
              await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), callEventOf(row));
              context.logger.warn("audit record finalised as unknown", { auditRecordId: row.id });
            },
          });
        } catch (error) {
          failed += 1;
          context.logger.error("audit record not swept", {
            auditRecordId: record.id,
            reason: error instanceof Error ? error.name : "unknown",
          });
        }
      }
      return stale.length === batchSize && failed < stale.length ? "more" : "idle";
    },
    intervalMs: poll,
    logger: context.logger,
    failureMessage: "audit sweep failed",
  });
}
