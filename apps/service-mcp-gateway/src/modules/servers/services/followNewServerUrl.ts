import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { ICallerPrincipal } from "../../../interfaces/ICallerPrincipal.ts";
import type { IDiscovery } from "../../../interfaces/IDiscovery.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { findServerTools } from "../../../repositories/findServerTools.ts";
import { insertTools } from "../../../repositories/insertTools.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { scheduleDefinitionCheck } from "../../../repositories/scheduleDefinitionCheck.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { serverCredentialOf } from "../../../services/serverCredentialOf.ts";
import { withdrawOpenApproval } from "../../../services/withdrawOpenApproval.ts";
import type { IToolSnapshotChanges } from "../interfaces/IToolSnapshotChanges.ts";
import { deleteTools } from "../repositories/deleteTools.ts";
import { updateServerCredentialRow } from "../repositories/updateServerCredentialRow.ts";
import { updateToolDefinition } from "../repositories/updateToolDefinition.ts";
import { toolSnapshotChangesOf } from "./toolSnapshotChangesOf.ts";

/** Why an open approval request of a tool is withdrawn when its server's URL changes. */
const URL_CHANGED = "The server's URL changed.";

/**
 * The writes of `writeServerUpdate` for a new URL before the server's row
 * is written: the stored tools follow the new list by name and wait for
 * the server's approval, their open requests withdrawn; the definition
 * check is taken over; the credential configuration is removed, with
 * `mcp-gateway.server.credentials_changed` when there was one.
 *
 * @param transaction - The tenant transaction that holds the server locked.
 * @param context - The request, with the definition check interval.
 * @param input - The locked row, the discovery at the new URL (undefined keeps the URL) and the actor.
 * @returns How the tools followed the new list (undefined without a new URL), or the write error.
 */
export async function followNewServerUrl(
  transaction: ITenantTransaction,
  context: IRequestContext,
  input: {
    readonly locked: IServerRow;
    readonly discovery: IDiscovery | undefined;
    readonly actor: ICallerPrincipal;
  },
): Promise<IResult<IToolSnapshotChanges | undefined, IRequestError>> {
  const { locked, discovery, actor } = input;
  if (discovery === undefined) return ok(undefined);
  const serverId = locked.id;
  const snapshot = toolSnapshotChangesOf(
    locked,
    await findServerTools(transaction, serverId),
    discovery.kind === "discovered" ? discovery.tools : [],
  );
  const followed = await followToolSnapshot(transaction, { snapshot, actor });
  if (!followed.isOk) return followed;
  // A new URL takes the check over from any claim in flight, whose list is of the old URL.
  await scheduleDefinitionCheck(transaction, {
    serverId,
    intervalMs: context.config.definitionChecks.interval,
    isChecked: discovery.kind === "discovered",
  });
  // Also without a credential: the configuration's `ETag` changes, so one read for the old URL cannot set a credential for the new one.
  const cleared = await updateServerCredentialRow(transaction, { serverId, credential: null });
  if (!cleared.isOk) return cleared;
  if (serverCredentialOf(locked) === undefined) return ok(snapshot);
  const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
    type: "mcp-gateway.server.credentials_changed",
    actor,
    data: { serverId, credentialKind: "none" },
  });
  return emitted.isOk ? ok(snapshot) : emitted;
}

/**
 * Withdraws the open requests of the stored tools, removes those no longer listed, stores the new definitions of
 * those listed again, waiting for approval, and the new tools.
 *
 * @param transaction - The tenant transaction that holds the server locked.
 * @param input - How the tools follow the new list, and the actor.
 * @returns Nothing, or the error of withdrawing a request.
 */
async function followToolSnapshot(
  transaction: ITenantTransaction,
  input: { readonly snapshot: IToolSnapshotChanges; readonly actor: ICallerPrincipal },
): Promise<IResult<void, IRequestError>> {
  const { snapshot, actor } = input;
  // The new server request covers every tool; what was asked for a single tool no longer applies.
  for (const tool of [...snapshot.removed, ...snapshot.kept]) {
    const withdrawn = await withdrawOpenApproval(transaction, {
      subjectType: "tools",
      subjectId: tool.id,
      actor,
      reason: URL_CHANGED,
    });
    if (!withdrawn.isOk) return withdrawn;
  }
  await deleteTools(
    transaction,
    snapshot.removed.map((tool) => tool.id),
  );
  for (const tool of snapshot.kept) {
    await updateToolDefinition(transaction, { ...tool, status: "pending_approval" });
  }
  await insertTools(transaction, snapshot.added);
  return ok(undefined);
}
