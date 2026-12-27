import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import { OBJECT_PERMISSIONS } from "@fundusstack/mcp-gateway-authz";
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
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IDiscovery } from "../../../interfaces/IDiscovery.ts";
import type { IServerRow } from "../../../interfaces/IServerRow.ts";
import { writeServerUpdate } from "./writeServerUpdate.ts";
import { serverResourceOf } from "./serverResourceOf.ts";
import { findServer } from "../../../repositories/findServer.ts";
import type { serversUpdateDocumentSchema } from "../schemas/serversUpdateDocumentSchema.ts";
import { serversAttributesSchema } from "../schemas/serversAttributesSchema.ts";
import { applyRelationships } from "../../../services/applyRelationships.ts";
import { changeObserveMode } from "./changeObserveMode.ts";
import { changeServerStatus } from "./changeServerStatus.ts";
import { discoverTools } from "../../../services/discoverTools.ts";
import { requestedChangesOf } from "./requestedChangesOf.ts";
import { settleServerSecrets } from "./settleServerSecrets.ts";

/**
 * `updateServer`: changes the name, description, owner or URL of a server
 * with `If-Match`, or its status alone (`changeServerStatus`) or its
 * observe mode alone (`changeObserveMode`). Needs
 * `mcp-gateway.use`, the operation's permission (`403`), and then
 * `mcp_gateway/server#manage`; a server that is missing, of another tenant
 * or not manageable by the caller is `404`. A new URL needs the feature `connect_servers`, which is off in demos
 * (`requireFeature`), and is a new definition: the tools are discovered again at it first (`422` as at
 * registration, without a credential), its credential configuration is
 * removed, since it was meant for the old URL's target system
 * (`mcp-gateway.server.credentials_changed`), the server goes back to `pending_approval` (or
 * `discovery_pending`) whatever its status was, its approval and that of
 * its tools are withdrawn in SpiceDB (the tools' in batches), an open approval request is
 * withdrawn and a new one opened for the new snapshot, the
 * stored tools follow the new list by name and wait for the server's
 * approval, which pins them again, and their own open requests are
 * withdrawn. Emits
 * `mcp-gateway.server.updated` with the changed attributes, nothing when
 * nothing changed.
 *
 * @param context - The request, with the caller whose permissions are checked.
 * @param input - The server's ID, the `If-Match` value and the parsed update document.
 * @returns The `200` result with the server's resource, or the `403`, `404`, `409`, `412`, `422`, `503` or write error.
 */
export async function updateServer(
  context: IRequestContext,
  input: {
    readonly serverId: string;
    readonly ifMatch: string;
    readonly document: z.output<typeof serversUpdateDocumentSchema>;
  },
): Promise<IResult<IOperationResult, IRequestError>> {
  const used = await requireTenantPermission(context, PERMISSIONS.use);
  if (!used.isOk) return used;
  const { serverId } = input;
  const sameId = checkDocumentId({ documentId: input.document.data.id, resourceId: serverId });
  if (!sameId.isOk) return sameId;
  const { status, reason, isObserved } = input.document.data.attributes;
  if (status !== undefined)
    return changeServerStatus(context, { serverId, ifMatch: input.ifMatch, status, reason });
  if (isObserved !== undefined) {
    return changeObserveMode(context, { serverId, ifMatch: input.ifMatch, isObserved });
  }
  return updateAttributes(context, input);
}

/**
 * Changes the name, description, owner or URL of a server; a new URL is discovered first.
 *
 * @param context - The request, with the caller whose permission on the server is checked.
 * @param input - The server's ID, the `If-Match` value and the parsed update document.
 * @returns The `200` result with the server's resource, or the `404`, `412`, `422` or write error.
 */
async function updateAttributes(
  context: IRequestContext,
  input: {
    readonly serverId: string;
    readonly ifMatch: string;
    readonly document: z.output<typeof serversUpdateDocumentSchema>;
  },
): Promise<IResult<IOperationResult, IRequestError>> {
  const { serverId } = input;
  const manages = await checkManages(context, serverId);
  if (!manages.isOk) return manages;
  const found = await matchingServerOf(context, input);
  if (!found.isOk) return found;
  const current = found.value;
  const { attributes } = input.document.data;
  const requested = requestedChangesOf(current, attributes);
  if (requested.changedFields.length === 0) {
    return ok(createResourceResult({ status: 200, resource: serverResourceOf(current) }));
  }
  const discovered = await discoveryOf(context, { current, url: requested.changes.url });
  if (!discovered.isOk) return discovered;
  const discovery = discovered.value;
  const updated = await withTenantTransaction(context, (transaction) =>
    writeServerUpdate(context, transaction, {
      serverId,
      ifMatch: input.ifMatch,
      attributes,
      current,
      requested,
      discovery,
    }),
  );
  if (!updated.isOk) return updated;
  const { row, messageIds } = updated.value;
  await applyRelationships(context, messageIds);
  // A new URL removed the credential.
  if (discovery !== undefined) await settleServerSecrets(context, current);
  return ok(createResourceResult({ status: 200, resource: serverResourceOf(row) }));
}

/**
 * The discovery of a new URL, asked before the transaction, which then only writes, and only while `connect_servers` is
 * available; never with the configured
 * credential, which was configured for the old URL's target system. The discovery may take long, so the caller's
 * permission is checked again after it.
 *
 * @param context - The request, with the caller whose permission on the server is checked again.
 * @param input - The server's row as read and the new URL; undefined keeps the URL.
 * @returns The discovery, undefined without a new URL, or the `404`, the refusal of the feature or the discovery's error.
 */
async function discoveryOf(
  context: IRequestContext,
  input: { readonly current: IServerRow; readonly url: string | undefined },
): Promise<IResult<IDiscovery | undefined, IRequestError>> {
  const { current, url } = input;
  if (url === undefined) return ok(undefined);
  const available = await requireFeature(context, "connect_servers");
  if (!available.isOk) return available;
  const discovered = await discoverTools(context, {
    url,
    credentialMode: serversAttributesSchema.shape.credentialMode.parse(current.credentialMode),
  });
  if (!discovered.isOk) return discovered;
  // The discovery may take long; a permission revoked meanwhile must not let the change through.
  const stillManages = await checkManages(context, current.id);
  return stillManages.isOk ? discovered : stillManages;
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

/**
 * The server's row, while it matches `If-Match`.
 *
 * @param context - The request, with the caller's tenant.
 * @param input - The server's ID and the `If-Match` value.
 * @returns The row, or the `404` or `412` error.
 */
async function matchingServerOf(
  context: IRequestContext,
  input: { readonly serverId: string; readonly ifMatch: string },
): Promise<IResult<IServerRow, IRequestError>> {
  const found = await withTenantTransaction(context, async (transaction) => {
    const row = await findServer(transaction, { serverId: input.serverId });
    return row === undefined ? err(notFoundError("The server")) : ok(row);
  });
  if (!found.isOk) return found;
  const matches = checkIfMatch({
    ifMatch: input.ifMatch,
    currentEtag: computeEtag(serverResourceOf(found.value)),
  });
  return matches.isOk ? found : matches;
}
