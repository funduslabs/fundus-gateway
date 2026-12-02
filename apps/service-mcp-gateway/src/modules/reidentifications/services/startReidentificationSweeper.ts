import { type PollingWorker, startPollingWorker } from "@funduslabs/events-server";
import { withReidentificationSweeperTransaction } from "../../../shared/database/withReidentificationSweeperTransaction.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import { findDueDeadlines } from "../repositories/findDueDeadlines.ts";
import { closeDueReidentification } from "./closeDueReidentification.ts";

/** Deadlines one round handles. */
const BATCH_SIZE = 50;

/** Rounds a deadline whose closing failed waits before it is tried again. */
const RETRY_ROUNDS = 10;

/**
 * Starts this replica's re-identification sweeper (ADR 0003 §3.4): every
 * `audit.reidentification.sweepInterval` it reads due deadlines of every
 * tenant, and those of requests older than a recorded restore, and closes
 * each re-identification in its tenant's transaction, with
 * `mcp_gateway.reidentification_closed`; a full batch is followed by the
 * next at once. Replicas may find the same deadline; the second finds it
 * closed. A closing that fails is logged and left out for
 * `RETRY_ROUNDS` intervals, so failing deadlines never hold back the ones
 * behind them.
 */
export function startReidentificationSweeper(context: ApplicationContext): PollingWorker {
  const { sweepInterval, restoredAt } = context.config.audit.reidentification;
  const retryAt = new Map<string, number>();
  return startPollingWorker({
    runRound: async () => {
      const now = Date.now();
      for (const [id, at] of retryAt) if (at <= now) retryAt.delete(id);
      const due = await withReidentificationSweeperTransaction(context, (database) =>
        findDueDeadlines(database, { limit: BATCH_SIZE, restoredAt, skipped: [...retryAt.keys()] }),
      );
      for (const deadline of due) {
        try {
          await closeDueReidentification(context, deadline);
        } catch (error) {
          retryAt.set(deadline.reidentificationId, Date.now() + RETRY_ROUNDS * sweepInterval);
          context.logger.warn("closing a re-identification failed", {
            reidentificationId: deadline.reidentificationId,
            reason: error instanceof Error ? error.message : String(error),
          });
        }
      }
      return due.length === BATCH_SIZE ? "more" : "idle";
    },
    intervalMs: sweepInterval,
    logger: context.logger,
    failureMessage: "re-identification sweep failed",
  });
}
