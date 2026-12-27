import { ok } from "@fundusstack/platform-sdk/core";
import type { IPollingWorker } from "@fundusstack/server-sdk/events";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import { withLifecycleSweeperTransaction } from "../../../repositories/withLifecycleSweeperTransaction.ts";
import { startTracedPollingWorker } from "../../../services/startTracedPollingWorker.ts";
import { deleteOldDeliveries } from "../repositories/deleteOldDeliveries.ts";

/** The most deliveries one round deletes; a full batch is followed by the next at once. */
const BATCH_SIZE = 500;

/**
 * Starts this replica's sweeper of handled deliveries: every
 * `durations.lifecycleSweep` it forgets the deliveries of every tenant that
 * are older than 30 days, also of a tenant that was deleted and gets no
 * further one, with the messages such a tenant left in the outbox.
 *
 * @param context - The application's context, with the sweep interval.
 * @returns The running worker, which the caller stops on shutdown.
 */
export function startLifecycleSweeper(context: IApplicationContext): IPollingWorker {
  return startTracedPollingWorker(context, {
    spanName: "fundus.mcp-gateway.lifecycle_sweep.round",
    runRound: async (round) => {
      const deleted = await withLifecycleSweeperTransaction(round, async (database) =>
        ok(await deleteOldDeliveries(database, BATCH_SIZE)),
      );
      if (!deleted.isOk) return deleted;
      if (deleted.value > 0) round.logger.info("handled deliveries deleted", { deleted: deleted.value });
      return ok(deleted.value === BATCH_SIZE ? "more" : "idle");
    },
    intervalMs: context.config.durations.lifecycleSweep,
    failureMessage: "lifecycle sweep failed",
    name: "lifecycle-sweeper",
  });
}
