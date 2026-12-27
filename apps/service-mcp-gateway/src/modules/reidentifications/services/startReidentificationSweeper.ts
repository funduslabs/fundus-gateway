import { ok } from "@fundusstack/platform-sdk/core";
import type { IPollingWorker } from "@fundusstack/server-sdk/events";
import { withReidentificationSweeperTransaction } from "../../../repositories/withReidentificationSweeperTransaction.ts";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import { errorFieldsOf } from "../../../services/errorFieldsOf.ts";
import { startTracedPollingWorker } from "../../../services/startTracedPollingWorker.ts";
import { findDueDeadlines } from "../repositories/findDueDeadlines.ts";
import { closeDueReidentification } from "./closeDueReidentification.ts";

/** Deadlines one round handles. */
const BATCH_SIZE = 50;

/** Rounds a deadline whose closing failed waits before it is tried again. */
const RETRY_ROUNDS = 10;

/**
 * Starts this replica's re-identification sweeper: every
 * `audit.reidentification.sweepInterval` it reads due deadlines of every
 * tenant, and those of requests older than a recorded restore, and closes
 * each re-identification in its tenant's transaction, with
 * `mcp-gateway.reidentification.closed`; a full batch is followed by the
 * next at once. Replicas may find the same deadline; the second finds it
 * closed. Every round runs in a span of its own. A closing that fails is
 * logged and left out for `RETRY_ROUNDS` intervals, so failing deadlines
 * never hold back the ones behind them.
 *
 * @param context - The application's context, with the sweep interval and the recorded restore time.
 * @returns The running worker, which the caller stops on shutdown.
 */
export function startReidentificationSweeper(context: IApplicationContext): IPollingWorker {
  const { sweepInterval, restoredAt } = context.config.audit.reidentification;
  const retryAt = new Map<string, number>();
  return startTracedPollingWorker(context, {
    spanName: "fundus.mcp-gateway.reidentification_sweep.round",
    runRound: async (round) => {
      const now = Date.now();
      for (const [id, at] of retryAt) if (at <= now) retryAt.delete(id);
      const read = await withReidentificationSweeperTransaction(round, async (database) =>
        ok(await findDueDeadlines(database, { limit: BATCH_SIZE, restoredAt, skipped: [...retryAt.keys()] })),
      );
      if (!read.isOk) return read;
      const due = read.value;
      for (const deadline of due) {
        const closed = await closeDueReidentification(round, deadline);
        if (!closed.isOk) {
          retryAt.set(deadline.reidentificationId, Date.now() + RETRY_ROUNDS * sweepInterval);
          round.logger.warn("closing a re-identification failed", {
            reidentificationId: deadline.reidentificationId,
            ...errorFieldsOf(closed.error.cause ?? closed.error),
          });
        }
      }
      return ok(due.length === BATCH_SIZE ? "more" : "idle");
    },
    intervalMs: sweepInterval,
    failureMessage: "re-identification sweep failed",
    name: "reidentification-sweeper",
  });
}
