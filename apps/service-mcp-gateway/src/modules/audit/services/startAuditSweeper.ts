import { ok } from "@fundusstack/platform-sdk/core";
import type { IPollingWorker } from "@fundusstack/server-sdk/events";
import { sql } from "drizzle-orm";
import { withAuditSweeperTransaction } from "../../../repositories/withAuditSweeperTransaction.ts";
import { withBackgroundTenantTransaction } from "../../../repositories/withBackgroundTenantTransaction.ts";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import { errorFieldsOf } from "../../../services/errorFieldsOf.ts";
import { startTracedPollingWorker } from "../../../services/startTracedPollingWorker.ts";
import { deleteInFlight } from "../../../repositories/deleteInFlight.ts";
import { findStaleCallRecords } from "../repositories/findStaleCallRecords.ts";
import { finishAuditRecord } from "../../../repositories/finishAuditRecord.ts";
import { auditRecord } from "../../../tables/auditRecord.ts";

/**
 * Finalises one stale record as `unknown` in its tenant's transaction, if
 * it is still `in_flight`, and drops its deadline; a failure is logged.
 *
 * @param round - The round's context.
 * @param record - The tenant ID and the record ID.
 * @returns Whether the record was swept.
 */
async function sweepRecord(
  round: IApplicationContext,
  record: { readonly tenantId: string; readonly id: string },
): Promise<boolean> {
  const swept = await withBackgroundTenantTransaction(round, {
    tenantId: record.tenantId,
    work: async (transaction) => {
      const row = await finishAuditRecord(transaction, record.id, {
        finishedAt: sql`now()`,
        outcome: "unknown",
        // Capped at the column's range, so a record lost for weeks is finalised too.
        durationMs: sql`least(2147483647, greatest(0, floor(extract(epoch from (now() - ${auditRecord.startedAt})) * 1000)))::int`,
      });
      await deleteInFlight(transaction, record.id);
      if (row !== undefined) {
        round.logger.warn("audit record finalised as unknown", { auditRecordId: row.id });
      }
      return ok(undefined);
    },
  });
  if (swept.isOk) return true;
  round.logger.error("audit record not swept", {
    auditRecordId: record.id,
    ...errorFieldsOf(swept.error.cause ?? swept.error),
  });
  return false;
}

/**
 * Starts this replica's audit sweeper: every
 * `audit.sweeper.poll` it reads the deadlines of `in_flight` records of
 * every tenant (`audit_in_flight`, ids and times only) and finalises each
 * record past its deadline as `unknown`, in its tenant's
 * transaction (its call's final write was lost: a crash, a failed commit).
 * The update is conditional on the record still being `in_flight`, so a
 * call that finishes meanwhile, or another replica's sweeper, wins without
 * a second write. Every round runs in a span of its own. A record that
 * fails is logged and left for the next round; the others go on.
 *
 * @param context - The application's context, with the sweeper's poll interval and batch size.
 * @returns The running worker, which the caller stops on shutdown.
 */
export function startAuditSweeper(context: IApplicationContext): IPollingWorker {
  const { poll, batchSize } = context.config.audit.sweeper;
  return startTracedPollingWorker(context, {
    spanName: "fundus.mcp-gateway.audit_sweep.round",
    runRound: async (round) => {
      const read = await withAuditSweeperTransaction(round, async (database) =>
        ok(await findStaleCallRecords(database, { limit: batchSize })),
      );
      if (!read.isOk) return read;
      const stale = read.value;
      let failed = 0;
      for (const record of stale) {
        if (!(await sweepRecord(round, record))) failed += 1;
      }
      return ok(stale.length === batchSize && failed < stale.length ? "more" : "idle");
    },
    intervalMs: poll,
    failureMessage: "audit sweep failed",
    name: "audit-sweeper",
  });
}
