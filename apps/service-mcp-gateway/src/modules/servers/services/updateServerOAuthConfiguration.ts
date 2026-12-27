import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { OBJECT_PERMISSIONS } from "@fundusstack/mcp-gateway-authz";
import {
  checkIfMatch,
  computeEtag,
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { holdsObjectPermission } from "../../../services/holdsObjectPermission.ts";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { oauthRedirectUriOf } from "../../../services/oauthRedirectUriOf.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import type { IServerOAuthConfiguration } from "../../../interfaces/IServerOAuthConfiguration.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import type { ICaller } from "../../../interfaces/ICaller.ts";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { checkClientSecretReference } from "./checkClientSecretReference.ts";
import { requestedOAuthConfigurationOf } from "./requestedOAuthConfigurationOf.ts";
import { saveServerSecrets } from "./saveServerSecrets.ts";
import { serverCredentialsResourceOf } from "./serverCredentialsResourceOf.ts";
import { serverOAuthConfigurationOf } from "../../../services/serverOAuthConfigurationOf.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { scheduleDefinitionCheck } from "../../../repositories/scheduleDefinitionCheck.ts";
import { updateServerOAuthRow } from "../repositories/updateServerOAuthRow.ts";
import type { serverOAuthUpdateSchema } from "../schemas/serverOAuthUpdateSchema.ts";

/** Whether a row holds this configuration already, so nothing is written. */
function holds(row: IServerRow, requested: IServerOAuthConfiguration): boolean {
  return JSON.stringify(serverOAuthConfigurationOf(row)) === JSON.stringify(requested);
}

/**
 * The OAuth part of `updateServerCredentials` for an `oauth_per_person`
 * server, after the server was read, its `ETag` matched and
 * its mode was checked: the issuer of a target without resource metadata,
 * a client registered beforehand and the scopes. The client's secret is a
 * platform secret, bound to the server for the caller (`saveServerSecrets`), that must resolve now for the tenant
 * (`422` `credential_unavailable`).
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
): Promise<IResult<IOperationResult, IRequestError>> {
  const { current } = input;
  const serverId = current.id;
  const redirectUri = oauthRedirectUriOf(context, serverId);
  const requested = requestedOAuthConfigurationOf(input.oauth);
  const saved = await saveServerSecrets(context, {
    current,
    reference: requested.client?.clientSecretReference ?? null,
    pointer: "/data/attributes/oauth/clientSecretReference",
    save: async () =>
      holds(current, requested)
        ? ok(current)
        : checkAndWriteConfiguration(context, { serverId, ifMatch: input.ifMatch, redirectUri, requested }),
  });
  if (!saved.isOk) return saved;
  return ok(
    createResourceResult({ status: 200, resource: serverCredentialsResourceOf(saved.value, redirectUri) }),
  );
}

/**
 * Checks the client secret of the requested configuration, which is bound to the server by now, and writes it.
 *
 * @param context - The request, with the caller whose permission on the server is checked again.
 * @param input - The server's ID, the `If-Match` value, the server's OAuth callback URL and the configuration.
 * @returns The server's row, or the `404`, `412`, `422` or write error.
 */
async function checkAndWriteConfiguration(
  context: IRequestContext,
  input: Parameters<typeof writeOAuthConfiguration>[2],
): Promise<IResult<IServerRow, IRequestError>> {
  const reference = input.requested.client?.clientSecretReference ?? null;
  if (reference !== null) {
    const resolvable = await checkClientSecretReference(context, reference);
    if (!resolvable.isOk) return resolvable;
  }
  // Resolving may take long; a permission revoked meanwhile must not let the change through.
  const manages = await holdsObjectPermission(context, OBJECT_PERMISSIONS.serverManage, input.serverId);
  if (!manages.isOk) return manages;
  if (!manages.value) return err(notFoundError("The server"));
  return withTenantTransaction(context, (transaction) =>
    writeOAuthConfiguration(transaction, context.caller, input),
  );
}

/**
 * Writes the configuration to the locked server row when `If-Match` matches and it changes anything, schedules a
 * definition check now and emits `mcp-gateway.server.credentials_changed`.
 *
 * @param transaction - The tenant transaction to write in.
 * @param caller - The caller, the event's actor.
 * @param input - The server's ID, the `If-Match` value, the server's OAuth callback URL and the configuration.
 * @returns The server's row, or the `404`, `412` or write error.
 */
async function writeOAuthConfiguration(
  transaction: ITenantTransaction,
  caller: ICaller,
  input: {
    readonly serverId: string;
    readonly ifMatch: string;
    readonly redirectUri: string | undefined;
    readonly requested: IServerOAuthConfiguration;
  },
): Promise<IResult<IServerRow, IRequestError>> {
  const { serverId, requested } = input;
  const locked = await findServer(transaction, { serverId, shouldLock: true });
  if (locked === undefined) return err(notFoundError("The server"));
  const matches = checkIfMatch({
    ifMatch: input.ifMatch,
    currentEtag: computeEtag(serverCredentialsResourceOf(locked, input.redirectUri)),
  });
  if (!matches.isOk) return matches;
  if (holds(locked, requested)) return ok(locked);
  const updatedWritten = await updateServerOAuthRow(transaction, { serverId, oauth: requested });
  if (!updatedWritten.isOk) return updatedWritten;
  // A check in flight listed with the old configuration's token: this takes its claim over and checks again now.
  await scheduleDefinitionCheck(transaction, { serverId, intervalMs: 0 });
  const emitted = await gatewayOutbox.emitEvent(outboxTransactionOf(transaction), {
    type: "mcp-gateway.server.credentials_changed",
    actor: { type: caller.principal.type, id: caller.principal.id },
    data: { serverId, credentialKind: "personal" },
  });
  if (!emitted.isOk) return emitted;
  return ok(updatedWritten.value);
}
