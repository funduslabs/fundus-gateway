import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { checkIfMatch, computeEtag, type IRequestError } from "@fundusstack/server-sdk/http";
import { notFoundError } from "../../../errors/notFoundError.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { scheduleDefinitionCheck } from "../../../repositories/scheduleDefinitionCheck.ts";
import { creationUpdatesOf } from "../../../services/creationUpdatesOf.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { queueRelationshipChanges } from "../../../services/queueRelationshipChanges.ts";
import { serverCredentialOf } from "../../../services/serverCredentialOf.ts";
import { storeDiscoveredTools } from "../../../services/storeDiscoveredTools.ts";
import type { IWriteServerCredentialArgs } from "../interfaces/IWriteServerCredentialArgs.ts";
import { updateServerCredentialRow } from "../repositories/updateServerCredentialRow.ts";
import { sameCredential } from "./sameCredential.ts";
import { serverCredentialsResourceOf } from "./serverCredentialsResourceOf.ts";
import { waitsForCredential } from "./waitsForCredential.ts";

/** Why a server waiting for its credential gets an approval request once it is configured. */
const CREDENTIAL_CONFIGURED = "The server's credential was configured.";

/**
 * The write of `updateServerCredentials` in its transaction: the locked
 * server must still match `If-Match` and fit the checked request; the
 * credential is written, the discovered tools of a server waiting for it
 * stored (or a definition check scheduled now), and
 * `mcp-gateway.server.credentials_changed` emitted, with the relationships
 * of the new tools queued. Nothing is written when the server holds the
 * credential already.
 *
 * @param transaction - The tenant transaction to write in.
 * @param context - The request, with the caller and the definition check interval.
 * @param args - The `If-Match` value, the OAuth callback URL, the row as read, the requested credential and the
 *   discovery with it.
 * @returns The server's row and the IDs of the queued relationship messages, or the `404`, `412` or write error.
 */
export async function writeServerCredential(
  transaction: ITenantTransaction,
  context: IRequestContext,
  args: IWriteServerCredentialArgs,
): Promise<IResult<{ readonly row: IServerRow; readonly messageIds: string[] }, IRequestError>> {
  const { current, requested } = args;
  const serverId = current.id;
  const locked = await lockedServerOf(transaction, args);
  if (!locked.isOk) return locked;
  // `If-Match: *` matches any version, so what was decided outside the lock is decided again.
  if (sameCredential(serverCredentialOf(locked.value), requested))
    return ok({ row: locked.value, messageIds: [] });
  if (locked.value.url !== current.url || waitsForCredential(locked.value) !== waitsForCredential(current)) {
    // Whether and where the server is discovered no longer fits this request.
    return err({
      code: "precondition_failed",
      detail: "The server changed while its credential was checked.",
    });
  }
  const updated = await updateServerCredentialRow(transaction, { serverId, credential: requested });
  if (!updated.isOk) return updated;
  const written = await storeOrRecheck(transaction, context, {
    row: updated.value,
    discovery: args.discovery,
  });
  if (!written.isOk) return written;
  const { row, toolIds } = written.value;
  const messageIds = await announceCredential(transaction, context, {
    serverId,
    isRemoved: requested === null,
    toolIds,
  });
  if (!messageIds.isOk) return messageIds;
  return ok({ row, messageIds: messageIds.value });
}

/**
 * Emits `mcp-gateway.server.credentials_changed` and queues the relationships of the server's new tools.
 *
 * @param transaction - The tenant transaction to write in.
 * @param context - The request, with the caller.
 * @param input - The server's ID, whether the credential was removed and the IDs of the stored tools.
 * @returns The IDs of the queued relationship messages, or the error of the event.
 */
async function announceCredential(
  transaction: ITenantTransaction,
  context: IRequestContext,
  input: { readonly serverId: string; readonly isRemoved: boolean; readonly toolIds: readonly string[] },
): Promise<IResult<string[], IRequestError>> {
  const { serverId, toolIds } = input;
  const { caller } = context;
  const outbox = outboxTransactionOf(transaction);
  const emitted = await gatewayOutbox.emitEvent(outbox, {
    type: "mcp-gateway.server.credentials_changed",
    actor: { type: caller.principal.type, id: caller.principal.id },
    data: { serverId, credentialKind: input.isRemoved ? "none" : "shared" },
  });
  if (!emitted.isOk) return emitted;
  return ok(
    await queueRelationshipChanges(outbox, {
      tenantId: caller.tenantId,
      serverId,
      writes: creationUpdatesOf({ tenantId: caller.tenantId, serverId, shouldCreateServer: false, toolIds }),
      removedToolIds: [],
      isServerRemoved: false,
      isApprovalWithdrawn: false,
    }),
  );
}

/**
 * The locked server row, while it still matches `If-Match`.
 *
 * @param transaction - The tenant transaction to read in.
 * @param args - The `If-Match` value, the OAuth callback URL and the row as read.
 * @returns The locked row, or the `404` or `412` error.
 */
async function lockedServerOf(
  transaction: ITenantTransaction,
  args: IWriteServerCredentialArgs,
): Promise<IResult<IServerRow, IRequestError>> {
  const locked = await findServer(transaction, { serverId: args.current.id, shouldLock: true });
  if (locked === undefined) return err(notFoundError("The server"));
  // Another change committed meanwhile: this one is based on an old version.
  const stillMatches = checkIfMatch({
    ifMatch: args.ifMatch,
    currentEtag: computeEtag(serverCredentialsResourceOf(locked, args.redirectUri)),
  });
  return stillMatches.isOk ? ok(locked) : stillMatches;
}

/**
 * Stores the tools discovered with the new credential, as at registration; without a discovery, a check in flight
 * that listed with the old credential is taken over and the server checked again now.
 *
 * @param transaction - The tenant transaction to write in.
 * @param context - The request, with the caller and the definition check interval.
 * @param input - The written row and the discovery with the new credential.
 * @returns The row and the IDs of the stored tools, or the write error.
 */
async function storeOrRecheck(
  transaction: ITenantTransaction,
  context: IRequestContext,
  input: { readonly row: IServerRow; readonly discovery: IWriteServerCredentialArgs["discovery"] },
): Promise<IResult<{ readonly row: IServerRow; readonly toolIds: string[] }, IRequestError>> {
  const { row, discovery } = input;
  if (discovery?.kind !== "discovered") {
    // A check in flight listed with the old credential: this takes its claim over and checks again now.
    await scheduleDefinitionCheck(transaction, { serverId: row.id, intervalMs: 0 });
    return ok({ row, toolIds: [] });
  }
  const { principal } = context.caller;
  return storeDiscoveredTools(transaction, {
    row,
    tools: discovery.tools,
    requester: { type: principal.type, id: principal.id },
    reason: CREDENTIAL_CONFIGURED,
    intervalMs: context.config.definitionChecks.interval,
  });
}
