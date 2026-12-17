import { sql } from "drizzle-orm";
import { withBackgroundTenantTransactionThrowing } from "../../../shared/database/withBackgroundTenantTransactionThrowing.ts";
import type { ApplicationContext } from "../../../shared/interfaces/ApplicationContext.ts";
import type { ReidentificationDeadline } from "../interfaces/ReidentificationDeadline.ts";
import { readReidentification } from "./readReidentification.ts";
import { closeReidentification } from "./closeReidentification.ts";
import { isBeforeRestore } from "./isBeforeRestore.ts";

/**
 * Closes one re-identification whose deadline the sweeper found due, in a
 * transaction of its tenant, after locking it and reading its deadline
 * again: `expired` when nobody decided within 7 days, `not_revealed` when
 * the requester did not reveal within the window, `restored` when it was
 * requested before a recorded database restore. A request
 * decided, revealed or closed meanwhile is left alone.
 */
export function closeDueReidentification(
  context: ApplicationContext,
  deadline: ReidentificationDeadline,
): Promise<void> {
  return withBackgroundTenantTransactionThrowing(context, {
    tenantId: deadline.tenantId,
    work: async (transaction) => {
      // A request a reveal or a decision holds is left for a later round, not waited for, so
      // one busy row never holds back the deadlines of other tenants.
      await transaction.database.execute(sql`set local lock_timeout = '2s'`);
      const view = await readReidentification(transaction, {
        reidentificationId: deadline.reidentificationId,
        lock: "update",
      });
      if (view === undefined || view.dueAt === null) return;
      const restored = isBeforeRestore(context.config, view.reidentification);
      if (!restored && view.dueAt.getTime() > Date.now()) return;
      const { status } = view.reidentification;
      if (status !== "requested" && status !== "approved") return;
      await closeReidentification(transaction, {
        view,
        reason: restored ? "restored" : status === "requested" ? "expired" : "not_revealed",
      });
    },
  });
}
