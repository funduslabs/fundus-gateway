import { type IResult, ok } from "@fundusstack/core";
import type { IRequestError } from "@fundusstack/server";
import type { IModuleLifecycleSteps } from "../../../interfaces/IModuleLifecycleSteps.ts";
import type { IPersonErasureOutcome } from "../../../interfaces/IPersonErasureOutcome.ts";
import { PURGE_BATCH_SIZE } from "../../../constants/PURGE_BATCH_SIZE.ts";
import { purgeKillSwitchRows } from "../repositories/purgeKillSwitchRows.ts";
import { endKillSwitchesOfPerson } from "../services/endKillSwitchesOfPerson.ts";

/**
 * What killSwitches contributes to the lifecycle (`lifecycleOrder`): the
 * purge of its kill switches, and the end of an erased person's kill
 * switches, each with its event.
 */
export const killSwitchLifecycleSteps: IModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) => ok(await purgeKillSwitchRows(transaction, PURGE_BATCH_SIZE)),
  personErasure: {
    endKillSwitches: async (
      _context,
      transaction,
      person,
    ): Promise<IResult<IPersonErasureOutcome, IRequestError>> => {
      const ended = await endKillSwitchesOfPerson(transaction, { userId: person.userId });
      if (!ended.isOk) return ended;
      return ok({ counts: { killSwitchCount: ended.value.count }, messageIds: ended.value.messageIds });
    },
  },
};
