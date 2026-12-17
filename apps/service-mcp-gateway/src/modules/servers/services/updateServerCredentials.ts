import { attempt, err, type IResult, ok } from "@fundusstack/core";
import { objectPermissions } from "@fundusstack/mcp-gateway-authz";
import { parseSecretReference } from "@fundusstack/secrets";
import {
  checkDocumentId,
  checkIfMatch,
  computeEtag,
  createResourceResult,
  type OperationResult,
  type RequestError,
} from "@fundusstack/server";
import type { z } from "zod";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { credentialsNotConfigurable } from "../credentialsNotConfigurable.ts";
import type { Discovery } from "../interfaces/Discovery.ts";
import type { ServerCredential } from "../interfaces/ServerCredential.ts";
import type { ServerRow } from "../interfaces/ServerRow.ts";
import { serverCredentialOf } from "../mappers/serverCredentialOf.ts";
import { serverCredentialsResourceOf } from "../mappers/serverCredentialsResourceOf.ts";
import { findServer } from "../repositories/findServer.ts";
import { scheduleDefinitionCheck } from "../repositories/scheduleDefinitionCheck.ts";
import { updateServerCredentialRow } from "../repositories/updateServerCredentialRow.ts";
import type { serverCredentialsUpdateDocumentSchema } from "../schemas/serverCredentialsUpdateDocumentSchema.ts";
import { secretProviderMissing } from "../secretProviderMissing.ts";
import { type credentialModes, referencedCredentialModes, storedCredentialMode } from "../serverConstants.ts";
import { storedSecretBindingOf } from "../mappers/storedSecretBindingOf.ts";
import { oauthRedirectUriOf } from "../../../shared/http/oauthRedirectUriOf.ts";
import { applyRelationships } from "./applyRelationships.ts";
import { assertCredentialKind } from "./assertCredentialKind.ts";
import { creationUpdatesOf } from "./creationUpdatesOf.ts";
import { credentialHeadersOf } from "./credentialHeadersOf.ts";
import { discoverTools } from "./discoverTools.ts";
import { queueRelationshipChanges } from "./queueRelationshipChanges.ts";
import { storeDiscoveredTools } from "./storeDiscoveredTools.ts";
import { updateServerOAuthConfiguration } from "./updateServerOAuthConfiguration.ts";
import { requestErrorOf } from "../../../shared/results/requestErrorOf.ts";

/** Why a server waiting for its credential gets an approval request once it is configured. */
const CREDENTIAL_CONFIGURED = "The server's credential was configured.";

/**
 * Whether two configurations are the same, so nothing is written. A stored
 * secret given again is always written: its ciphertext differs each time,
 * and the value is never compared.
 */
function sameCredential(left: ServerCredential | undefined, right: ServerCredential | null): boolean {
  if (left === undefined || right === null) return left === undefined && right === null;
  return (
    right.ciphertext === null &&
    left.ciphertext === null &&
    left.reference === right.reference &&
    left.injection === right.injection &&
    left.headerName === right.headerName
  );
}

/** Whether a server waits for its credential before its tools can be discovered. */
function waitsForCredential(row: ServerRow): boolean {
  return row.status === "discovery_pending" && row.discoveryNextStep === "configure_credentials";
}

/**
 * Checks that a provider resolves the reference's scheme and that a
 * dynamic secret is one of Vault, `422`
 * `secret_provider_missing` otherwise; and, with Vault configured, that a
 * `dynamic_secret` names a `dynamic` mount and a `secret_reference` none, `422` `secret_kind_mismatch` otherwise, so a stored
 * secret is never taken for a lease and no lease is issued that nothing
 * revokes.
 */
function assertResolvable(
  context: RequestContext,
  mode: string,
  reference: string,
): IResult<void, RequestError> {
  // The document schema accepts only references that parse.
  const scheme = parseSecretReference(reference)?.scheme;
  if (mode === "dynamic_secret" && scheme !== "vault") {
    return err(
      secretProviderMissing("A dynamic secret is a secret of HashiCorp Vault: use a vault:// reference."),
    );
  }
  if (scheme === undefined || !context.secretSchemes.includes(scheme)) {
    return err(
      secretProviderMissing(`No secret provider of the gateway resolves ${scheme ?? "this"}:// references.`),
    );
  }
  return assertCredentialKind(context, mode, reference);
}

/**
 * `updateServerCredentials`: sets or removes the credential configuration
 * of a `secret_reference` or `dynamic_secret` server with `If-Match`: the secret reference, never a value, and how the resolved value
 * is sent; for a `stored_secret` server the secret itself, which is
 * encrypted with the data key of the server's tenant, bound to the server and
 * its URL, and never answered (`secretStored`); for an `oauth_per_person` server its OAuth configuration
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
 */
export async function updateServerCredentials(
  context: RequestContext,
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
  const manages = await holdsObjectPermission(context, objectPermissions.serverManage, serverId);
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
  let discovery: Discovery | undefined;
  if (requested !== null) {
    if (requested.reference !== null) {
      const resolvable = assertResolvable(context, current.credentialMode, requested.reference);
      if (!resolvable.isOk) return resolvable;
    }
    const credential = await credentialHeadersOf(context, {
      tenantId: caller.tenantId,
      server: current,
      mode: current.credentialMode,
      credential: requested,
      signal: context.request.signal,
    });
    if (!credential.isOk) return credential;
    const discovered = waitsForCredential(current)
      ? await discoverTools(context, {
          url: current.url,
          credentialMode: current.credentialMode as (typeof credentialModes)[number],
          credentialHeaders: credential.value.headers,
        })
      : ok(undefined);
    // A dynamic secret issued for this check lives only as long as it.
    await credential.value.release();
    if (!discovered.isOk) return discovered;
    discovery = discovered.value;
  }
  // Resolving and discovering may take long; a permission revoked meanwhile must not let the change through.
  const stillManages = await holdsObjectPermission(context, objectPermissions.serverManage, serverId);
  if (!stillManages.isOk) return stillManages;
  if (!stillManages.value) return err(notFound);
  const actor = { type: caller.principal.type, id: caller.principal.id };
  const updated = await withTenantTransaction(context, async (transaction) => {
    const locked = await findServer(transaction, { serverId, lock: true });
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
    await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.server.credentials_changed",
      actor,
      data: { serverId, credentialKind: requested === null ? "none" : "shared" },
    });
    const messageIds = await queueRelationshipChanges(outbox, {
      tenantId: caller.tenantId,
      serverId,
      writes: creationUpdatesOf({ tenantId: caller.tenantId, serverId, withServer: false, toolIds }),
      removedToolIds: [],
      serverRemoved: false,
      approvalWithdrawn: false,
    });
    return ok({ row, messageIds });
  });
  if (!updated.isOk) return updated;
  const { row, messageIds } = updated.value;
  await applyRelationships(context, messageIds);
  return ok(createResourceResult({ status: 200, resource: serverCredentialsResourceOf(row, redirectUri) }));
}

/**
 * The configuration a request asks for, `null` to remove it: a reference
 * as it is, a secret encrypted for the server (`storedSecretBindingOf`).
 * `409` `credentials_not_configurable` when the server's mode has no such
 * credential.
 */
async function requestedCredentialOf(
  context: RequestContext,
  input: {
    readonly current: ServerRow;
    readonly attributes: z.output<typeof serverCredentialsUpdateDocumentSchema>["data"]["attributes"];
  },
): Promise<IResult<ServerCredential | null, RequestError>> {
  const { current, attributes } = input;
  // The document schema requires the injection with a reference or a secret, and the header name exactly with `header`.
  const injection = attributes.injection ?? "authorization_bearer";
  const headerName = attributes.injection === "header" ? (attributes.headerName ?? null) : null;
  if (attributes.secret !== undefined) {
    if (current.credentialMode !== storedCredentialMode) {
      return err(credentialsNotConfigurable(current.credentialMode, "secret"));
    }
    const { secret } = attributes;
    if (secret === null) return ok(null);
    const ciphertext = await attempt(() =>
      context.storedSecrets.encrypt({
        tenantId: context.caller.tenantId,
        plaintext: secret,
        associatedData: storedSecretBindingOf(current),
      }),
    );
    if (!ciphertext.isOk) return err(requestErrorOf(ciphertext.error));
    return ok({ reference: null, ciphertext: ciphertext.value, injection, headerName });
  }
  if (!referencedCredentialModes.includes(current.credentialMode)) {
    return err(credentialsNotConfigurable(current.credentialMode, "reference"));
  }
  if (attributes.reference === null || attributes.reference === undefined) return ok(null);
  return ok({ reference: attributes.reference, ciphertext: null, injection, headerName });
}
