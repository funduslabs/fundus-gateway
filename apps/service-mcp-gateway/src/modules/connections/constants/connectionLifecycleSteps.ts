import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { ModuleLifecycleSteps } from "../../../interfaces/ModuleLifecycleSteps.ts";
import type { PersonErasureOutcome } from "../../../interfaces/PersonErasureOutcome.ts";
import { purgeConnectionRows } from "../services/purgeConnectionRows.ts";
import { revokeConnectionsOfPerson } from "../services/revokeConnectionsOfPerson.ts";
import { purgeConnectionBatchSize } from "./purgeConnectionBatchSize.ts";

/**
 * What connections contributes to the lifecycle (`lifecycleOrder`): the
 * purge of its connections, each revoked at its target first, and the
 * revocation of an erased person's connections.
 */
export const connectionLifecycleSteps: ModuleLifecycleSteps = {
  tenantPurge: (context, transaction) => purgeConnectionRows(context, transaction, purgeConnectionBatchSize),
  personErasure: {
    revokeConnections: async (
      context,
      transaction,
      person,
    ): Promise<IResult<PersonErasureOutcome, RequestError>> => {
      const revoked = await revokeConnectionsOfPerson(context, transaction, { userId: person.userId });
      if (!revoked.isOk) return revoked;
      return ok({ counts: { connectionCount: revoked.value }, messageIds: [] });
    },
  },
};
