import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { secretReferencesOf } from "../../../services/secretReferencesOf.ts";
import { secretObjectOf } from "./secretObjectOf.ts";

/**
 * Ends the bindings of the secrets a server referenced, once it was
 * committed that it no longer does: the server was removed, its credential
 * removed or its URL changed. What is stored now decides. A failure leaves
 * the binding to the next sweep (`startSecretBindingSweeper`) and is logged.
 *
 * @param context - The request, with the caller's tenant and the binder.
 * @param previous - The server's row before the change; without a secret nothing is asked.
 */
export async function settleServerSecrets(context: IRequestContext, previous: IServerRow): Promise<void> {
  if (secretReferencesOf(previous).length === 0) return;
  const settled = await context.secretBinder.settle(secretObjectOf(context, previous.id));
  if (settled.isOk) return;
  context.logger.warn("secret bindings not settled", {
    serverId: previous.id,
    reason: settled.error.code,
  });
}
