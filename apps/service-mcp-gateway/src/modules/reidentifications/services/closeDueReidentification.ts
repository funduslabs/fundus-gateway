import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import { sql } from "drizzle-orm";
import { withBackgroundTenantTransaction } from "../../../repositories/withBackgroundTenantTransaction.ts";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import type { IReidentificationDeadline } from "../interfaces/IReidentificationDeadline.ts";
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
 *
 * @param context - The application's context, with the recorded restore time.
 * @param deadline - The tenant ID and re-identification ID of the deadline the sweeper found.
 * @returns Success also when nothing was closed, or the error of the transaction, e.g. a lock timeout.
 */
export function closeDueReidentification(
  context: IApplicationContext,
  deadline: IReidentificationDeadline,
): Promise<IResult<void, RequestError>> {
  return withBackgroundTenantTransaction(context, {
    tenantId: deadline.tenantId,
    work: async (transaction): Promise<IResult<void, RequestError>> => {
      // A request a reveal or a decision holds is left for a later round, not waited for, so
      // one busy row never holds back the deadlines of other tenants.
      await transaction.database.execute(sql`set local lock_timeout = '2s'`);
      const viewRead = await readReidentification(transaction, {
        reidentificationId: deadline.reidentificationId,
        lock: "update",
      });
      if (!viewRead.isOk) return viewRead;
      const view = viewRead.value;
      if (view === undefined || view.dueAt === null) return ok(undefined);
      const restored = isBeforeRestore(context.config, view.reidentification);
      if (!restored && view.dueAt.getTime() > Date.now()) return ok(undefined);
      const { status } = view.reidentification;
      if (status !== "requested" && status !== "approved") return ok(undefined);
      const closed = await closeReidentification(transaction, {
        view,
        reason: restored ? "restored" : status === "requested" ? "expired" : "not_revealed",
      });
      return closed.isOk ? ok(undefined) : closed;
    },
  });
}
