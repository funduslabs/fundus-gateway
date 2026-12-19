import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { ModuleLifecycleSteps } from "../../../interfaces/ModuleLifecycleSteps.ts";
import type { PersonErasureOutcome } from "../../../interfaces/PersonErasureOutcome.ts";
import { purgeBatchSize } from "../../../constants/purgeBatchSize.ts";
import { purgeReidentificationRows } from "../repositories/purgeReidentificationRows.ts";
import { closeReidentificationsOfPseudonym } from "../services/closeReidentificationsOfPseudonym.ts";

/**
 * What reidentifications contributes to the lifecycle (`lifecycleOrder`):
 * the purge of its re-identifications, and for an erased person whose
 * pseudonym's mapping row is locked, the close of its open
 * re-identifications as `subject_erased`.
 */
export const reidentificationLifecycleSteps: ModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) =>
    ok(await purgeReidentificationRows(transaction, purgeBatchSize)),
  personErasure: {
    closeReidentifications: async (
      _context,
      transaction,
      person,
    ): Promise<IResult<PersonErasureOutcome, RequestError>> => {
      if (person.pseudonym === undefined) return ok({ counts: { reidentificationCount: 0 }, messageIds: [] });
      const closed = await closeReidentificationsOfPseudonym(transaction, person.pseudonym);
      if (!closed.isOk) return closed;
      return ok({ counts: { reidentificationCount: closed.value }, messageIds: [] });
    },
  },
};
