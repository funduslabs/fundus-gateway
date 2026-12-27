import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import { sql } from "drizzle-orm";
import { withBackgroundTenantTransaction } from "../../../repositories/withBackgroundTenantTransaction.ts";
import type { IApplicationContext } from "../../../interfaces/IApplicationContext.ts";
import type { IReidentificationDeadline } from "../interfaces/IReidentificationDeadline.ts";
import type { IReidentificationView } from "../interfaces/IReidentificationView.ts";
import { readReidentification } from "./readReidentification.ts";
import { closeReidentification } from "./closeReidentification.ts";
import { isBeforeRestore } from "./isBeforeRestore.ts";

/**
 * Why a due re-identification closes: `restored` when it was requested
 * before a recorded restore, else `expired` while undecided and
 * `not_revealed` once approved; none when it is not due or not open.
 *
 * @param context - The application's context, with the recorded restore time.
 * @param view - The locked re-identification with its due time.
 * @returns The close reason, or `undefined` to leave it alone.
 */
function closeReasonOf(
  context: IApplicationContext,
  view: IReidentificationView,
): "restored" | "expired" | "not_revealed" | undefined {
  if (view.dueAt === null) return undefined;
  const restored = isBeforeRestore(context.config, view.reidentification);
  if (!restored && view.dueAt.getTime() > Date.now()) return undefined;
  const { status } = view.reidentification;
  if (status !== "requested" && status !== "approved") return undefined;
  if (restored) return "restored";
  return status === "requested" ? "expired" : "not_revealed";
}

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
): Promise<IResult<void, IRequestError>> {
  return withBackgroundTenantTransaction(context, {
    tenantId: deadline.tenantId,
    work: async (transaction): Promise<IResult<void, IRequestError>> => {
      // A request a reveal or a decision holds is left for a later round, not waited for, so
      // one busy row never holds back the deadlines of other tenants.
      await transaction.database.execute(sql`set local lock_timeout = '2s'`);
      const viewRead = await readReidentification(transaction, {
        reidentificationId: deadline.reidentificationId,
        lock: "update",
      });
      if (!viewRead.isOk) return viewRead;
      const view = viewRead.value;
      if (view === undefined) return ok(undefined);
      const reason = closeReasonOf(context, view);
      if (reason === undefined) return ok(undefined);
      const closed = await closeReidentification(transaction, { view, reason });
      return closed.isOk ? ok(undefined) : closed;
    },
  });
}
