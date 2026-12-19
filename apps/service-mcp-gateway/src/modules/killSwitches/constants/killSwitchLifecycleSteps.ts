import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { ModuleLifecycleSteps } from "../../../interfaces/ModuleLifecycleSteps.ts";
import type { PersonErasureOutcome } from "../../../interfaces/PersonErasureOutcome.ts";
import { purgeBatchSize } from "../../../constants/purgeBatchSize.ts";
import { purgeKillSwitchRows } from "../repositories/purgeKillSwitchRows.ts";
import { endKillSwitchesOfPerson } from "../services/endKillSwitchesOfPerson.ts";

/**
 * What killSwitches contributes to the lifecycle (`lifecycleOrder`): the
 * purge of its kill switches, and the end of an erased person's kill
 * switches, each with its event.
 */
export const killSwitchLifecycleSteps: ModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) => ok(await purgeKillSwitchRows(transaction, purgeBatchSize)),
  personErasure: {
    endKillSwitches: async (
      _context,
      transaction,
      person,
    ): Promise<IResult<PersonErasureOutcome, RequestError>> => {
      const ended = await endKillSwitchesOfPerson(transaction, { userId: person.userId });
      if (!ended.isOk) return ended;
      return ok({ counts: { killSwitchCount: ended.value.count }, messageIds: ended.value.messageIds });
    },
  },
};
