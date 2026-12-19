import { attempt, err, type IResult, ok } from "@fundusstack/core";
import { OBJECT_PERMISSIONS } from "@fundusstack/mcp-gateway-authz";
import { parseSecretReference } from "@fundusstack/secrets";
import {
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
import { oauthRedirectUriOf } from "../../../services/oauthRedirectUriOf.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { credentialUnavailable } from "../../../errors/credentialUnavailable.ts";
import type { IServerOAuthConfiguration } from "../../../interfaces/IServerOAuthConfiguration.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { serverCredentialsResourceOf } from "./serverCredentialsResourceOf.ts";
import { serverOAuthConfigurationOf } from "../../../services/serverOAuthConfigurationOf.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { scheduleDefinitionCheck } from "../../../repositories/scheduleDefinitionCheck.ts";
import { updateServerOAuthRow } from "../repositories/updateServerOAuthRow.ts";
import type { serverOAuthUpdateSchema } from "../schemas/serverOAuthUpdateSchema.ts";
import { secretProviderMissing } from "../errors/secretProviderMissing.ts";
import { requestErrorOf } from "../../../errors/requestErrorOf.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

/**
 * The configuration a document asks for, with its client secret as
 * `clientSecret` encrypted; `null` members are discovered, registered or the
 * target's.
 */
function requestedOf(
  oauth: z.output<typeof serverOAuthUpdateSchema> | null,
  clientSecret: string | null,
): IServerOAuthConfiguration {
  return {
    issuer: oauth?.issuer ?? null,
    client:
      oauth?.clientId === undefined
        ? null
        : {
            clientId: oauth.clientId,
            clientSecretReference: oauth.clientSecretReference ?? null,
            clientSecret,
            tokenEndpointAuthMethod:
              oauth.tokenEndpointAuthMethod ??
              (oauth.clientSecretReference === undefined && clientSecret === null
                ? "none"
                : "client_secret_basic"),
          },
    scopes: oauth?.scopes ?? null,
  };
}

/**
 * A pre-registered client's secret encrypted with the data key of the
 * caller's tenant, bound to the tenant, issuer and client id.
 */
async function storedClientSecretOf(
  context: IRequestContext,
  input: { readonly issuer: string; readonly clientId: string; readonly clientSecret: string },
): Promise<IResult<string, RequestError>> {
  const tenantId = context.caller.tenantId;
  const oauth = await context.oauthConnections.clientOf(tenantId);
  if (!oauth.isOk) return oauth;
  const encrypted = oauth.value.encryptClientSecret({ ...input, tenantId });
  return encrypted.isOk ? ok(encrypted.value.ciphertext) : err(requestErrorOfStack(encrypted.error));
}

/** Whether a row holds this configuration already, so nothing is written. */
function holds(row: IServerRow, requested: IServerOAuthConfiguration): boolean {
  return JSON.stringify(serverOAuthConfigurationOf(row)) === JSON.stringify(requested);
}

/**
 * The OAuth part of `updateServerCredentials` for an `oauth_per_person`
 * server, after the server was read, its `ETag` matched and
 * its mode was checked: the issuer of a target without resource metadata,
 * a client registered beforehand and the scopes. The client's secret is a
 * secret reference that must resolve now for the tenant (`422`
 * `secret_provider_missing` or `credential_unavailable`), or a value the
 * gateway stores encrypted with the tenant's data key and never answers; a new
 * configuration without it removes the stored one.
 * Writes the configuration with `mcp-gateway.server.credentials_changed`
 * (`personal`); nothing when nothing changed. The target discovered with the
 * old configuration is not used again; people's connections
 * made with another client stop being used.
 *
 * @param context - The request, with the caller whose permission on the server is checked again.
 * @param input - The server's row as read, the `If-Match` value and the requested OAuth configuration, or `null`.
 * @returns The `200` result with the `server-credentials` resource, or the `404`, `412`, `422` or write error.
 */
export async function updateServerOAuthConfiguration(
  context: IRequestContext,
  input: {
    readonly current: IServerRow;
    readonly ifMatch: string;
    readonly oauth: z.output<typeof serverOAuthUpdateSchema> | null;
  },
): Promise<IResult<OperationResult, RequestError>> {
  const { current } = input;
  const serverId = current.id;
  const redirectUri = oauthRedirectUriOf(context, serverId);
  const { clientId, clientSecret, issuer } = input.oauth ?? {};
  // The schema requires the issuer and the client id with a secret.
  const stored =
    clientSecret === undefined || clientId === undefined || issuer === undefined
      ? ok(null)
      : await storedClientSecretOf(context, { issuer, clientId, clientSecret });
  if (!stored.isOk) return stored;
  const requested = requestedOf(input.oauth, stored.value);
  if (holds(current, requested)) {
    return ok(
      createResourceResult({ status: 200, resource: serverCredentialsResourceOf(current, redirectUri) }),
    );
  }
  const { caller } = context;
  const reference = requested.client?.clientSecretReference ?? null;
  if (reference !== null) {
    // The document schema accepts only references that parse.
    const scheme = parseSecretReference(reference)?.scheme;
    if (scheme === undefined || !context.secretSchemes.includes(scheme)) {
      return err(
        secretProviderMissing(
          `No secret provider of the gateway resolves ${scheme ?? "this"}:// references.`,
        ),
      );
    }
    const resolving = await attempt(() =>
      context.secretResolver.resolve(reference, {
        tenantId: caller.tenantId,
        signal: context.request.signal,
      }),
    );
    if (!resolving.isOk) {
      const { code } = requestErrorOf(resolving.error);
      return err(credentialUnavailable(code === "internal" ? "secret_provider_failed" : code));
    }
    if (!resolving.value.isOk) return err(credentialUnavailable(resolving.value.error.code));
  }
  // Resolving may take long; a permission revoked meanwhile must not let the change through.
  const notFound = notFoundError("The server");
  const manages = await holdsObjectPermission(context, OBJECT_PERMISSIONS.serverManage, serverId);
  if (!manages.isOk) return manages;
  if (!manages.value) return err(notFound);
  const row = await withTenantTransaction(context, async (transaction) => {
    const locked = await findServer(transaction, { serverId, shouldLock: true });
    if (locked === undefined) return err(notFound);
    const matches = checkIfMatch({
      ifMatch: input.ifMatch,
      currentEtag: computeEtag(serverCredentialsResourceOf(locked, redirectUri)),
    });
    if (!matches.isOk) return matches;
    if (holds(locked, requested)) return ok(locked);
    const updatedWritten = await updateServerOAuthRow(transaction, { serverId, oauth: requested });
    if (!updatedWritten.isOk) return updatedWritten;
    const updated = updatedWritten.value;
    // A check in flight listed with the old configuration's token: this takes its claim over and checks again now.
    await scheduleDefinitionCheck(transaction, { serverId, intervalMs: 0 });
    const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
      type: "mcp-gateway.server.credentials_changed",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: { serverId, credentialKind: "personal" },
    });
    if (!emitted.isOk) return emitted;
    return ok(updated);
  });
  if (!row.isOk) return row;
  return ok(
    createResourceResult({ status: 200, resource: serverCredentialsResourceOf(row.value, redirectUri) }),
  );
}
