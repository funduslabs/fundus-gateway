import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IModuleLifecycleSteps } from "../../../interfaces/IModuleLifecycleSteps.ts";
import type { IPersonErasureOutcome } from "../../../interfaces/IPersonErasureOutcome.ts";
import { PURGE_BATCH_SIZE } from "../../../constants/PURGE_BATCH_SIZE.ts";
import { purgePermissionRows } from "../repositories/purgePermissionRows.ts";
import { lockGrantsOfPerson } from "../services/lockGrantsOfPerson.ts";
import { revokeGrantsOfPerson } from "../services/revokeGrantsOfPerson.ts";

/**
 * What permissions contributes to the lifecycle (`lifecycleOrder`): the
 * purge of its grants, and for an erased person the lock of their grants
 * and later the revocation of each, with its event.
 */
export const permissionLifecycleSteps: IModuleLifecycleSteps = {
  tenantPurge: async (_context, transaction) => ok(await purgePermissionRows(transaction, PURGE_BATCH_SIZE)),
  personErasure: {
    lockGrants: async (
      _context,
      transaction,
      person,
    ): Promise<IResult<IPersonErasureOutcome, IRequestError>> => {
      await lockGrantsOfPerson(transaction, { userId: person.userId });
      return ok({ counts: {}, messageIds: [] });
    },
    revokeGrants: async (
      _context,
      transaction,
      person,
    ): Promise<IResult<IPersonErasureOutcome, IRequestError>> => {
      const revoked = await revokeGrantsOfPerson(transaction, { userId: person.userId });
      if (!revoked.isOk) return revoked;
      return ok({ counts: { grantCount: revoked.value.count }, messageIds: revoked.value.messageIds });
    },
  },
};
