import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { ModuleLifecycleSteps } from "../../../interfaces/ModuleLifecycleSteps.ts";
import type { PersonErasureOutcome } from "../../../interfaces/PersonErasureOutcome.ts";
import { purgeBatchSize } from "../../../constants/purgeBatchSize.ts";
import { purgePermissionRows } from "../repositories/purgePermissionRows.ts";
import { lockGrantsOfPerson } from "../services/lockGrantsOfPerson.ts";
import { revokeGrantsOfPerson } from "../services/revokeGrantsOfPerson.ts";

/**
 * What permissions contributes to the lifecycle (`lifecycleOrder`): the
 * purge of its grants, and for an erased person the lock of their grants
 * and later the revocation of each, with its event.
 */
export const permissionLifecycleSteps: ModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) => ok(await purgePermissionRows(transaction, purgeBatchSize)),
  personErasure: {
    lockGrants: async (
      _context,
      transaction,
      person,
    ): Promise<IResult<PersonErasureOutcome, RequestError>> => {
      await lockGrantsOfPerson(transaction, { userId: person.userId });
      return ok({ counts: {}, messageIds: [] });
    },
    revokeGrants: async (
      _context,
      transaction,
      person,
    ): Promise<IResult<PersonErasureOutcome, RequestError>> => {
      const revoked = await revokeGrantsOfPerson(transaction, { userId: person.userId });
      if (!revoked.isOk) return revoked;
      return ok({ counts: { grantCount: revoked.value.count }, messageIds: revoked.value.messageIds });
    },
  },
};
