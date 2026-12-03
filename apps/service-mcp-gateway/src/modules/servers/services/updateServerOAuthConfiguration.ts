import { isFundusError } from "@funduslabs/core";
import { eventPrefix, objectPermissions } from "@funduslabs/mcp-gateway-contracts";
import { parseSecretReference } from "@funduslabs/secrets";
import { assertIfMatch, computeEtag, createResourceResult, type OperationResult } from "@funduslabs/server";
import type { z } from "zod";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import { oauthRedirectUriOf } from "../../../shared/http/oauthRedirectUriOf.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { credentialUnavailable } from "../credentialUnavailable.ts";
import type { ServerOAuthConfiguration } from "../interfaces/ServerOAuthConfiguration.ts";
import type { ServerRow } from "../interfaces/ServerRow.ts";
import { serverCredentialsResourceOf } from "../mappers/serverCredentialsResourceOf.ts";
import { serverOAuthConfigurationOf } from "../mappers/serverOAuthConfigurationOf.ts";
import { findServer } from "../repositories/findServer.ts";
import { scheduleDefinitionCheck } from "../repositories/scheduleDefinitionCheck.ts";
import { updateServerOAuthRow } from "../repositories/updateServerOAuthRow.ts";
import type { serverOAuthUpdateSchema } from "../schemas/serverOAuthUpdateSchema.ts";
import { secretProviderMissing } from "../secretProviderMissing.ts";

/** The configuration a document asks for; `null` members are discovered, registered or the target's. */
function requestedOf(oauth: z.output<typeof serverOAuthUpdateSchema> | null): ServerOAuthConfiguration {
  return {
    issuer: oauth?.issuer ?? null,
    client:
      oauth?.clientId === undefined
        ? null
        : {
            clientId: oauth.clientId,
            clientSecretReference: oauth.clientSecretReference ?? null,
            tokenEndpointAuthMethod:
              oauth.tokenEndpointAuthMethod ??
              (oauth.clientSecretReference === undefined ? "none" : "client_secret_basic"),
          },
    scopes: oauth?.scopes ?? null,
  };
}

/** Whether a row holds this configuration already, so nothing is written. */
function holds(row: ServerRow, requested: ServerOAuthConfiguration): boolean {
  return JSON.stringify(serverOAuthConfigurationOf(row)) === JSON.stringify(requested);
}

/**
 * The OAuth part of `updateServerCredentials` for an `oauth_per_person`
 * server (ADR 0025 §1), after the server was read, its `ETag` matched and
 * its mode was checked: the issuer of a target without resource metadata,
 * a client registered beforehand and the scopes. The client's secret is a
 * secret reference that must resolve now for the tenant (`422`
 * `secret_provider_missing` or `credential_unavailable`), never a value.
 * Writes the configuration with `mcp_gateway.server_credentials_changed`
 * (`personal`); nothing when nothing changed. The target discovered with the
 * old configuration is not used again (ADR 0025 §2); people's connections
 * made with another client stop being used.
 */
export async function updateServerOAuthConfiguration(
  context: RequestContext,
  input: {
    readonly current: ServerRow;
    readonly ifMatch: string;
    readonly oauth: z.output<typeof serverOAuthUpdateSchema> | null;
  },
): Promise<OperationResult> {
  const { current } = input;
  const serverId = current.id;
  const redirectUri = oauthRedirectUriOf(context, serverId);
  const requested = requestedOf(input.oauth);
  if (holds(current, requested)) {
    return createResourceResult({ status: 200, resource: serverCredentialsResourceOf(current, redirectUri) });
  }
  const { caller } = context;
  const reference = requested.client?.clientSecretReference ?? null;
  if (reference !== null) {
    // The document schema accepts only references that parse.
    const scheme = parseSecretReference(reference)?.scheme;
    if (scheme === undefined || !context.secretSchemes.includes(scheme)) {
      throw secretProviderMissing(
        `No secret provider of the gateway resolves ${scheme ?? "this"}:// references.`,
      );
    }
    try {
      await context.secretResolver.resolve(reference, {
        tenantId: caller.tenantId,
        signal: context.request.signal,
      });
    } catch (error) {
      throw credentialUnavailable(isFundusError(error) ? error.code : "secret_provider_failed");
    }
  }
  // Resolving may take long; a permission revoked meanwhile must not let the change through.
  if (!(await holdsObjectPermission(context, objectPermissions.serverManage, serverId))) {
    throw notFoundError("The server");
  }
  const row = await withTenantTransaction(context, async (transaction) => {
    const locked = await findServer(transaction, { serverId, lock: true });
    if (locked === undefined) return undefined;
    assertIfMatch({
      ifMatch: input.ifMatch,
      currentEtag: computeEtag(serverCredentialsResourceOf(locked, redirectUri)),
    });
    if (holds(locked, requested)) return locked;
    const updated = await updateServerOAuthRow(transaction, { serverId, oauth: requested });
    // A check in flight listed with the old configuration's token: this takes its claim over and checks again now.
    await scheduleDefinitionCheck(transaction, { serverId, intervalMs: 0 });
    await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
      type: `${eventPrefix}.server_credentials_changed`,
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: { serverId, credentialKind: "personal" },
    });
    return updated;
  });
  if (row === undefined) throw notFoundError("The server");
  return createResourceResult({ status: 200, resource: serverCredentialsResourceOf(row, redirectUri) });
}
