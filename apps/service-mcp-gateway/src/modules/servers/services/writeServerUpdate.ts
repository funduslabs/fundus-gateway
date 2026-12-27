import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { checkIfMatch, computeEtag, type IRequestError } from "@fundusstack/server-sdk/http";
import { notFoundError } from "../../../errors/notFoundError.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { openServerApproval } from "../../../services/openServerApproval.ts";
import { withdrawOpenApproval } from "../../../services/withdrawOpenApproval.ts";
import type { IDiscovery } from "../../../interfaces/IDiscovery.ts";
import type { IServerChanges } from "../../../interfaces/IServerChanges.ts";
import { serverResourceOf } from "./serverResourceOf.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { findServerTools } from "../../../repositories/findServerTools.ts";
import { updateServerRow } from "../../../repositories/updateServerRow.ts";
import { approvalSnapshotOf } from "../../../services/approvalSnapshotOf.ts";
import { requestedChangesOf } from "./requestedChangesOf.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import type { ICallerPrincipal } from "../../../interfaces/ICallerPrincipal.ts";
import type { IWriteServerUpdateArgs } from "../interfaces/IWriteServerUpdateArgs.ts";
import { followNewServerUrl } from "./followNewServerUrl.ts";
import { announceServerUpdate } from "./announceServerUpdate.ts";

/** The status, next step and discovery time a new discovery gives a server. */
function discoveredStateOf(discovery: IDiscovery): IServerChanges {
  return discovery.kind === "discovered"
    ? { status: "pending_approval", discoveryNextStep: null, discoveredAt: new Date() }
    : { status: "discovery_pending", discoveryNextStep: discovery.nextStep, discoveredAt: null };
}

/** Why an open approval request of a server is withdrawn when its URL changes. */
const URL_CHANGED = "The server's URL changed.";

/**
 * The writes of `updateServer` in the transaction that holds the server
 * locked: the request checked again against the locked row (`412`), then
 * for a new URL the tools of the new snapshot, the next definition check,
 * the removed credential and its event, the withdrawn and the new approval
 * request; the changed row, `mcp-gateway.server.updated` and the queued
 * relationship changes. Returns the row and the ids of the queued messages.
 *
 * @param context - The request, with the caller who is the events' actor.
 * @param transaction - The tenant transaction to lock the server and write in.
 * @param input - The server's ID, `If-Match`, the attributes, the row read before with its changes, and the discovery.
 * @returns The written row and the queued message IDs, or the `404`, `412` or write error.
 */
export async function writeServerUpdate(
  context: IRequestContext,
  transaction: ITenantTransaction,
  input: IWriteServerUpdateArgs,
): Promise<IResult<{ readonly row: IServerRow; readonly messageIds: readonly string[] }, IRequestError>> {
  const { serverId, discovery } = input;
  const { caller } = context;
  const relocked = await lockedChangesOf(transaction, input);
  if (!relocked.isOk) return relocked;
  const { locked, locking } = relocked.value;
  if (locking.changedFields.length === 0) return ok({ row: locked, messageIds: [] });
  const actor = { type: caller.principal.type, id: caller.principal.id };
  const snapshot = await followNewServerUrl(transaction, context, { locked, discovery, actor });
  if (!snapshot.isOk) return snapshot;
  const rowWritten = await updateServerRow(transaction, {
    serverId,
    changes: {
      ...locking.changes,
      ...(discovery === undefined
        ? {}
        : { ...discoveredStateOf(discovery), urlSetByType: actor.type, urlSetById: actor.id }),
    },
  });
  if (!rowWritten.isOk) return rowWritten;
  const row = rowWritten.value;
  const renewed = await renewServerApproval(transaction, { row, discovery, actor });
  if (!renewed.isOk) return renewed;
  const messageIds = await announceServerUpdate(transaction, context, {
    serverId,
    changedFields: locking.changedFields,
    snapshot: snapshot.value,
  });
  if (!messageIds.isOk) return messageIds;
  return ok({ row, messageIds: messageIds.value });
}

/**
 * The locked server and the changes the request makes to it, while it still matches `If-Match` and the URL the
 * discovery was made for.
 *
 * @param transaction - The tenant transaction to lock the server in.
 * @param input - The server's ID, `If-Match`, the attributes, the row read before with its changes, and the discovery.
 * @returns The locked row and its changes, or the `404` or `412` error.
 */
async function lockedChangesOf(
  transaction: ITenantTransaction,
  input: IWriteServerUpdateArgs,
): Promise<
  IResult<
    { readonly locked: IServerRow; readonly locking: ReturnType<typeof requestedChangesOf> },
    IRequestError
  >
> {
  const { requested, discovery } = input;
  const locked = await findServer(transaction, { serverId: input.serverId, shouldLock: true });
  if (locked === undefined) return err(notFoundError("The server"));
  // Another change committed while the tools were discovered: this one is based on an old version.
  const stillMatches = checkIfMatch({
    ifMatch: input.ifMatch,
    currentEtag: computeEtag(serverResourceOf(locked)),
  });
  if (!stillMatches.isOk) return stillMatches;
  // `If-Match: *` matches any version, so the changes are taken again from the locked row.
  const locking = requestedChangesOf(locked, input.attributes);
  if (
    locking.changes.url !== requested.changes.url ||
    (discovery !== undefined && locked.url !== input.current.url)
  ) {
    // The URL changed meanwhile: the discovery (or its absence) no longer fits this request.
    return err({
      code: "precondition_failed",
      detail: "The server changed while its tools were discovered.",
    });
  }
  return ok({ locked, locking });
}

/**
 * Withdraws the open approval request of a server with a new URL, whose snapshot no longer exists, and opens one for
 * the new snapshot once its tools were discovered.
 *
 * @param transaction - The tenant transaction that holds the server locked.
 * @param input - The written row, the discovery at the new URL (undefined keeps the URL) and the actor.
 * @returns Nothing, or the error of an approval request.
 */
async function renewServerApproval(
  transaction: ITenantTransaction,
  input: {
    readonly row: IServerRow;
    readonly discovery: IDiscovery | undefined;
    readonly actor: ICallerPrincipal;
  },
): Promise<IResult<void, IRequestError>> {
  const { row, discovery, actor } = input;
  if (discovery === undefined) return ok(undefined);
  // What an open request asked to approve no longer exists; the new snapshot needs its own.
  const withdrawn = await withdrawOpenApproval(transaction, {
    subjectType: "servers",
    subjectId: row.id,
    actor,
    reason: URL_CHANGED,
  });
  if (!withdrawn.isOk) return withdrawn;
  if (discovery.kind !== "discovered") return ok(undefined);
  const opened = await openServerApproval(transaction, {
    server: row,
    subjectType: "servers",
    subjectId: row.id,
    requester: actor,
    reason: URL_CHANGED,
    ...approvalSnapshotOf(row, await findServerTools(transaction, row.id)),
  });
  return opened.isOk ? ok(undefined) : opened;
}
