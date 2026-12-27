import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { OBJECT_PERMISSIONS } from "../../../constants/OBJECT_PERMISSIONS.ts";
import {
  checkDocumentId,
  checkIfMatch,
  computeEtag,
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { holdsObjectPermission } from "../../../services/holdsObjectPermission.ts";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { requireFeature } from "../../../services/requireFeature.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { credentialsNotConfigurable } from "../errors/credentialsNotConfigurable.ts";
import { serverCredentialOf } from "../../../services/serverCredentialOf.ts";
import { serverCredentialsResourceOf } from "./serverCredentialsResourceOf.ts";
import { findServer } from "../../../repositories/findServer.ts";
import type { serverCredentialsUpdateDocumentSchema } from "../schemas/serverCredentialsUpdateDocumentSchema.ts";
import { oauthRedirectUriOf } from "../../../services/oauthRedirectUriOf.ts";
import { applyRelationships } from "../../../services/applyRelationships.ts";
import { updateServerOAuthConfiguration } from "./updateServerOAuthConfiguration.ts";
import { sameCredential } from "./sameCredential.ts";
import { requestedCredentialOf } from "./requestedCredentialOf.ts";
import { checkRequestedCredential } from "./checkRequestedCredential.ts";
import { saveServerSecrets } from "./saveServerSecrets.ts";
import { writeServerCredential } from "./writeServerCredential.ts";
import type { IServerCredential } from "../../../interfaces/IServerCredential.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";

/**
 * `updateServerCredentials`: sets or removes the credential configuration
 * of a `secret_reference` server with `If-Match`: the reference of a platform secret, never a value, and how the
 * resolved value is sent; for an `oauth_per_person` server its OAuth configuration
 * (`updateServerOAuthConfiguration`). Needs
 * `gateway/server#manage`; missing, of another tenant or not
 * manageable it is `404`. Storing a configuration is off in demos (`connect_servers`), removing one is not. A configuration of another mode is `409`
 * `credentials_not_configurable`. The secret is bound to the server for the caller, who needs the right `use` on it
 * (`403`, `saveServerSecrets`), and a new reference must then resolve now for the
 * server's tenant (`422`); the value is used for that check and dropped. A binding the server no longer needs is ended.
 * A server waiting for its credential (`discovery_pending`,
 * `configure_credentials`) is discovered again with it before anything is
 * written (`422` as at registration, also when the server refuses the
 * credential): its tools are stored, it becomes `pending_approval` with an
 * approval request and its definition checks start, as at registration.
 * Otherwise a definition check in flight, which listed with the old
 * credential, is taken over and the server is checked again right away.
 * Changing the configuration needs no new approval: the approver approved
 * the mode, which stays. Emits
 * `gateway.server.credentials_changed` with how the target system is
 * reached from now on (`shared`, or `none` once the reference is removed);
 * nothing when nothing changed.
 *
 * @param context - The request, with the caller whose permission on the server is checked.
 * @param input - The server's ID, the `If-Match` value and the parsed `server-credentials` document.
 * @returns The `200` result with the `server-credentials` resource, or the `403`, `404`, `409`, `412`, `422`, `503` or write error.
 */
export async function updateServerCredentials(
  context: IRequestContext,
  input: {
    readonly serverId: string;
    readonly ifMatch: string;
    readonly document: z.output<typeof serverCredentialsUpdateDocumentSchema>;
  },
): Promise<IResult<IOperationResult, IRequestError>> {
  const { serverId } = input;
  const sameId = checkDocumentId({ documentId: input.document.data.id, resourceId: serverId });
  if (!sameId.isOk) return sameId;
  const manages = await checkManages(context, serverId);
  if (!manages.isOk) return manages;
  const available = await checkMayStore(context, input.document.data.attributes);
  if (!available.isOk) return available;
  const redirectUri = oauthRedirectUriOf(context, serverId);
  const found = await withTenantTransaction(context, async (transaction) => {
    const row = await findServer(transaction, { serverId });
    return row === undefined ? err(notFoundError("The server")) : ok(row);
  });
  if (!found.isOk) return found;
  const current = found.value;
  const matches = checkIfMatch({
    ifMatch: input.ifMatch,
    currentEtag: computeEtag(serverCredentialsResourceOf(current, redirectUri)),
  });
  if (!matches.isOk) return matches;
  const { attributes } = input.document.data;
  if (attributes.oauth === undefined) {
    return updateSharedCredential(context, { current, ifMatch: input.ifMatch, attributes, redirectUri });
  }
  if (current.credentialMode !== "oauth_per_person") {
    return err(credentialsNotConfigurable(current.credentialMode, "oauth"));
  }
  return updateServerOAuthConfiguration(context, {
    current,
    ifMatch: input.ifMatch,
    oauth: attributes.oauth,
  });
}

/**
 * Sets or removes the credential of a server reached with a shared credential, with the binding of its secret.
 *
 * @param context - The request, with the caller whose permission on the server is checked again.
 * @param input - The server's row as read, the `If-Match` value, the document's attributes and the OAuth callback URL.
 * @returns The `200` result with the `server-credentials` resource, or the `404`, `409`, `412`, `422` or write error.
 */
async function updateSharedCredential(
  context: IRequestContext,
  input: {
    readonly current: IServerRow;
    readonly ifMatch: string;
    readonly attributes: z.output<typeof serverCredentialsUpdateDocumentSchema>["data"]["attributes"];
    readonly redirectUri: string | undefined;
  },
): Promise<IResult<IOperationResult, IRequestError>> {
  const { current, redirectUri } = input;
  const requestedCredential = requestedCredentialOf({ current, attributes: input.attributes });
  if (!requestedCredential.isOk) return requestedCredential;
  const requested = requestedCredential.value;
  const saved = await saveServerSecrets(context, {
    current,
    reference: requested?.reference ?? null,
    pointer: "/data/attributes/reference",
    save: async () =>
      // Nothing to write, but a binding somebody ended at the platform is there again.
      sameCredential(serverCredentialOf(current), requested)
        ? ok({ row: current, messageIds: [] })
        : checkAndWriteCredential(context, { ...input, requested }),
  });
  if (!saved.isOk) return saved;
  const { row, messageIds } = saved.value;
  await applyRelationships(context, messageIds);
  return ok(createResourceResult({ status: 200, resource: serverCredentialsResourceOf(row, redirectUri) }));
}

/**
 * Checks the requested credential, which is bound to the server by now, and writes it.
 *
 * @param context - The request, with the caller whose permission on the server is checked again.
 * @param input - The server's row as read, the `If-Match` value, the OAuth callback URL and the credential, or `null`.
 * @returns The server's row and the IDs of the queued relationship messages, or the `404`, `412`, `422` or write error.
 */
async function checkAndWriteCredential(
  context: IRequestContext,
  input: {
    readonly current: IServerRow;
    readonly ifMatch: string;
    readonly redirectUri: string | undefined;
    readonly requested: IServerCredential | null;
  },
): Promise<IResult<{ readonly row: IServerRow; readonly messageIds: string[] }, IRequestError>> {
  const { current, requested } = input;
  const checked = await checkRequestedCredential(context, { current, requested });
  if (!checked.isOk) return checked;
  // Resolving and discovering may take long; a permission revoked meanwhile must not let the change through.
  const stillManages = await checkManages(context, current.id);
  if (!stillManages.isOk) return stillManages;
  return withTenantTransaction(context, (transaction) =>
    writeServerCredential(transaction, context, {
      ifMatch: input.ifMatch,
      redirectUri: input.redirectUri,
      current,
      requested,
      discovery: checked.value,
    }),
  );
}

/**
 * Storing a credential is part of the feature `connect_servers`, which is off in demos; removing one is not.
 *
 * @param context - The request, with the caller whose tenant is asked for.
 * @param attributes - The requested configuration; `null` removes the one there is.
 * @returns Nothing, or the `403` or `503` of the feature.
 */
async function checkMayStore(
  context: IRequestContext,
  attributes: z.output<typeof serverCredentialsUpdateDocumentSchema>["data"]["attributes"],
): Promise<IResult<void, IRequestError>> {
  const isRemoval = (attributes.reference ?? null) === null && (attributes.oauth ?? null) === null;
  return isRemoval ? ok(undefined) : requireFeature(context, "connect_servers");
}

/**
 * Checks that the caller may manage the server.
 *
 * @param context - The request, with the caller whose permission is checked.
 * @param serverId - The server's ID.
 * @returns Nothing, or the `404` or the error of the check.
 */
async function checkManages(
  context: IRequestContext,
  serverId: string,
): Promise<IResult<void, IRequestError>> {
  const manages = await holdsObjectPermission(context, OBJECT_PERMISSIONS.serverManage, serverId);
  if (!manages.isOk) return manages;
  return manages.value ? ok(undefined) : err(notFoundError("The server"));
}
