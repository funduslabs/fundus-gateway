import { err, type IResult, ok } from "@fundusstack/core";
import { OBJECT_PERMISSIONS } from "@fundusstack/mcp-gateway-authz";
import {
  checkDocumentId,
  checkIfMatch,
  computeEtag,
  createResourceResult,
  type OperationResult,
  type RequestError,
} from "@fundusstack/server";
import type { z } from "zod";
import { holdsObjectPermission } from "../../../services/holdsObjectPermission.ts";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { credentialsNotConfigurable } from "../errors/credentialsNotConfigurable.ts";
import { serverCredentialOf } from "../../../services/serverCredentialOf.ts";
import { serverCredentialsResourceOf } from "./serverCredentialsResourceOf.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { scheduleDefinitionCheck } from "../../../repositories/scheduleDefinitionCheck.ts";
import { updateServerCredentialRow } from "../repositories/updateServerCredentialRow.ts";
import type { serverCredentialsUpdateDocumentSchema } from "../schemas/serverCredentialsUpdateDocumentSchema.ts";
import { oauthRedirectUriOf } from "../../../services/oauthRedirectUriOf.ts";
import { applyRelationships } from "../../../services/applyRelationships.ts";
import { creationUpdatesOf } from "../../../services/creationUpdatesOf.ts";
import { queueRelationshipChanges } from "../../../services/queueRelationshipChanges.ts";
import { storeDiscoveredTools } from "../../../services/storeDiscoveredTools.ts";
import { updateServerOAuthConfiguration } from "./updateServerOAuthConfiguration.ts";
import { sameCredential } from "./sameCredential.ts";
import { waitsForCredential } from "./waitsForCredential.ts";
import { requestedCredentialOf } from "./requestedCredentialOf.ts";
import { checkRequestedCredential } from "./checkRequestedCredential.ts";

/** Why a server waiting for its credential gets an approval request once it is configured. */
const CREDENTIAL_CONFIGURED = "The server's credential was configured.";

/**
 * `updateServerCredentials`: sets or removes the credential configuration
 * of a `secret_reference` or `dynamic_secret` server with `If-Match`: the secret reference, never a value, and how the resolved value
 * is sent; for a `stored_secret` server the secret itself, which is
 * encrypted with the data key of the server's tenant, bound to the server and
 * its URL, and never answered (`isSecretStored`); for an `oauth_per_person` server its OAuth configuration
 * (`updateServerOAuthConfiguration`). Needs
 * `mcp_gateway/server#manage`; missing, of another tenant or not
 * manageable it is `404`, a configuration of another mode `409`
 * `credentials_not_configurable`. A new reference must resolve now for the
 * server's tenant (`422`) after it is checked against the mode
 * (`assertResolvable`); the value is used for that check and dropped, a
 * dynamic secret's lease revoked. A new secret is decrypted again before
 * it is written, so a key management that cannot read it is noticed now.
 * A server waiting for its credential (`discovery_pending`,
 * `configure_credentials`) is discovered again with it before anything is
 * written (`422` as at registration, also when the server refuses the
 * credential): its tools are stored, it becomes `pending_approval` with an
 * approval request and its definition checks start, as at registration.
 * Otherwise a definition check in flight, which listed with the old
 * credential, is taken over and the server is checked again right away.
 * Changing the configuration needs no new approval: the approver approved
 * the mode, which stays. Emits
 * `mcp-gateway.server.credentials_changed` with how the target system is
 * reached from now on (`shared`, or `none` once the reference is removed);
 * nothing when nothing changed.
 *
 * @param context - The request, with the caller whose permission on the server is checked.
 * @param input - The server's ID, the `If-Match` value and the parsed `server-credentials` document.
 * @returns The `200` result with the `server-credentials` resource, or the `404`, `409`, `412`, `422` or write error.
 */
export async function updateServerCredentials(
  context: IRequestContext,
  input: {
    readonly serverId: string;
    readonly ifMatch: string;
    readonly document: z.output<typeof serverCredentialsUpdateDocumentSchema>;
  },
): Promise<IResult<OperationResult, RequestError>> {
  const { serverId } = input;
  const sameId = checkDocumentId({ documentId: input.document.data.id, resourceId: serverId });
  if (!sameId.isOk) return sameId;
  const notFound = notFoundError("The server");
  const manages = await holdsObjectPermission(context, OBJECT_PERMISSIONS.serverManage, serverId);
  if (!manages.isOk) return manages;
  if (!manages.value) return err(notFound);
  const found = await withTenantTransaction(context, async (transaction) => {
    const row = await findServer(transaction, { serverId });
    return row === undefined ? err(notFound) : ok(row);
  });
  if (!found.isOk) return found;
  const current = found.value;
  const redirectUri = oauthRedirectUriOf(context, serverId);
  const matches = checkIfMatch({
    ifMatch: input.ifMatch,
    currentEtag: computeEtag(serverCredentialsResourceOf(current, redirectUri)),
  });
  if (!matches.isOk) return matches;
  const { attributes } = input.document.data;
  if (attributes.oauth !== undefined) {
    if (current.credentialMode !== "oauth_per_person") {
      return err(credentialsNotConfigurable(current.credentialMode, "oauth"));
    }
    return updateServerOAuthConfiguration(context, {
      current,
      ifMatch: input.ifMatch,
      oauth: attributes.oauth,
    });
  }
  const { caller } = context;
  const requestedCredential = await requestedCredentialOf(context, { current, attributes });
  if (!requestedCredential.isOk) return requestedCredential;
  const requested = requestedCredential.value;
  if (sameCredential(serverCredentialOf(current), requested)) {
    return ok(
      createResourceResult({ status: 200, resource: serverCredentialsResourceOf(current, redirectUri) }),
    );
  }
  const checked = await checkRequestedCredential(context, { current, requested });
  if (!checked.isOk) return checked;
  const discovery = checked.value;
  // Resolving and discovering may take long; a permission revoked meanwhile must not let the change through.
  const stillManages = await holdsObjectPermission(context, OBJECT_PERMISSIONS.serverManage, serverId);
  if (!stillManages.isOk) return stillManages;
  if (!stillManages.value) return err(notFound);
  const actor = { type: caller.principal.type, id: caller.principal.id };
  const updated = await withTenantTransaction(context, async (transaction) => {
    const locked = await findServer(transaction, { serverId, shouldLock: true });
    if (locked === undefined) return err(notFound);
    // Another change committed meanwhile: this one is based on an old version.
    const stillMatches = checkIfMatch({
      ifMatch: input.ifMatch,
      currentEtag: computeEtag(serverCredentialsResourceOf(locked, redirectUri)),
    });
    if (!stillMatches.isOk) return stillMatches;
    // `If-Match: *` matches any version, so what was decided outside the lock is decided again.
    if (sameCredential(serverCredentialOf(locked), requested)) return ok({ row: locked, messageIds: [] });
    if (locked.url !== current.url || waitsForCredential(locked) !== waitsForCredential(current)) {
      // Whether and where the server is discovered no longer fits this request.
      return err({
        code: "precondition_failed",
        detail: "The server changed while its credential was checked.",
      });
    }
    const updated = await updateServerCredentialRow(transaction, { serverId, credential: requested });
    if (!updated.isOk) return updated;
    let row = updated.value;
    const outbox = outboxTransactionOf(transaction);
    let toolIds: string[] = [];
    if (discovery?.kind === "discovered") {
      const stored = await storeDiscoveredTools(transaction, {
        row,
        tools: discovery.tools,
        requester: actor,
        reason: CREDENTIAL_CONFIGURED,
        intervalMs: context.config.definitionChecks.interval,
      });
      if (!stored.isOk) return stored;
      ({ row, toolIds } = stored.value);
    }
    if (discovery?.kind !== "discovered") {
      // A check in flight listed with the old credential: this takes its claim over and checks again now.
      await scheduleDefinitionCheck(transaction, { serverId, intervalMs: 0 });
    }
    const emitted = await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.server.credentials_changed",
      actor,
      data: { serverId, credentialKind: requested === null ? "none" : "shared" },
    });
    if (!emitted.isOk) return emitted;
    const messageIds = await queueRelationshipChanges(outbox, {
      tenantId: caller.tenantId,
      serverId,
      writes: creationUpdatesOf({ tenantId: caller.tenantId, serverId, shouldCreateServer: false, toolIds }),
      removedToolIds: [],
      isServerRemoved: false,
      isApprovalWithdrawn: false,
    });
    return ok({ row, messageIds });
  });
  if (!updated.isOk) return updated;
  const { row, messageIds } = updated.value;
  await applyRelationships(context, messageIds);
  return ok(createResourceResult({ status: 200, resource: serverCredentialsResourceOf(row, redirectUri) }));
}
