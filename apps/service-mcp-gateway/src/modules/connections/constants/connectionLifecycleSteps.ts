import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { IModuleLifecycleSteps } from "../../../interfaces/IModuleLifecycleSteps.ts";
import type { IPersonErasureOutcome } from "../../../interfaces/IPersonErasureOutcome.ts";
import { purgeConnectionRows } from "../services/purgeConnectionRows.ts";
import { revokeConnectionsOfPerson } from "../services/revokeConnectionsOfPerson.ts";
import { PURGE_CONNECTION_BATCH_SIZE } from "./PURGE_CONNECTION_BATCH_SIZE.ts";

/**
 * What connections contributes to the lifecycle (`lifecycleOrder`): the
 * purge of its connections, each revoked at its target first, and the
 * revocation of an erased person's connections.
 */
export const connectionLifecycleSteps: IModuleLifecycleSteps = {
  tenantPurge: (context, transaction) =>
    purgeConnectionRows(context, transaction, PURGE_CONNECTION_BATCH_SIZE),
  personErasure: {
    revokeConnections: async (
      context,
      transaction,
      person,
    ): Promise<IResult<IPersonErasureOutcome, IRequestError>> => {
      const revoked = await revokeConnectionsOfPerson(context, transaction, { userId: person.userId });
      if (!revoked.isOk) return revoked;
      return ok({ counts: { connectionCount: revoked.value }, messageIds: [] });
    },
  },
};
