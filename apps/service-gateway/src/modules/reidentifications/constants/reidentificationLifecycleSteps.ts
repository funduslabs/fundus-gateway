import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IModuleLifecycleSteps } from "../../../interfaces/IModuleLifecycleSteps.ts";
import type { IPersonErasureOutcome } from "../../../interfaces/IPersonErasureOutcome.ts";
import { PURGE_BATCH_SIZE } from "../../../constants/PURGE_BATCH_SIZE.ts";
import { purgeReidentificationRows } from "../repositories/purgeReidentificationRows.ts";
import { closeReidentificationsOfPseudonym } from "../services/closeReidentificationsOfPseudonym.ts";

/**
 * What reidentifications contributes to the lifecycle (`lifecycleOrder`):
 * the purge of its re-identifications, and for an erased person whose
 * pseudonym's mapping row is locked, the close of its open
 * re-identifications as `subject_erased`.
 */
export const reidentificationLifecycleSteps: IModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) =>
    ok(await purgeReidentificationRows(transaction, PURGE_BATCH_SIZE)),
  personErasure: {
    closeReidentifications: async (
      _context,
      transaction,
      person,
    ): Promise<IResult<IPersonErasureOutcome, IRequestError>> => {
      if (person.pseudonym === undefined) return ok({ counts: { reidentificationCount: 0 }, messageIds: [] });
      const closed = await closeReidentificationsOfPseudonym(transaction, person.pseudonym);
      if (!closed.isOk) return closed;
      return ok({ counts: { reidentificationCount: closed.value }, messageIds: [] });
    },
  },
};
