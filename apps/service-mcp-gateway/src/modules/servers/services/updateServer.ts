import { err, type IResult, ok } from "@fundusstack/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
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
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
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

/**
 * `updateServer`: changes the name, description, owner or URL of a server
 * with `If-Match`, or its status alone (`changeServerStatus`) or its
 * observe mode alone (`changeObserveMode`). Needs
 * `mcp-gateway.use`, the operation's permission (`403`), and then
 * `mcp_gateway/server#manage`; a server that is missing, of another tenant
 * or not manageable by the caller is `404`. A new URL is a new definition: the tools are discovered again at it first (`422` as at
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
 * @returns The `200` result with the server's resource, or the `403`, `404`, `409`, `412`, `422` or write error.
 */
export async function updateServer(
  context: IRequestContext,
  input: {
    readonly serverId: string;
    readonly ifMatch: string;
    readonly document: z.output<typeof serversUpdateDocumentSchema>;
  },
): Promise<IResult<OperationResult, RequestError>> {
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
  const matches = checkIfMatch({
    ifMatch: input.ifMatch,
    currentEtag: computeEtag(serverResourceOf(current)),
  });
  if (!matches.isOk) return matches;
  const requested = requestedChangesOf(current, input.document.data.attributes);
  if (requested.changedFields.length === 0) {
    return ok(createResourceResult({ status: 200, resource: serverResourceOf(current) }));
  }
  // The upstream server is asked before the transaction, which then only writes.
  // Never with the configured credential: it was configured for the old URL's target system.
  const discovered =
    requested.changes.url === undefined
      ? ok(undefined)
      : await discoverTools(context, {
          url: requested.changes.url,
          credentialMode: serversAttributesSchema.shape.credentialMode.parse(current.credentialMode),
        });
  if (!discovered.isOk) return discovered;
  const discovery = discovered.value;
  // The discovery may take long; a permission revoked meanwhile must not let the change through.
  if (discovery !== undefined) {
    const stillManages = await holdsObjectPermission(context, OBJECT_PERMISSIONS.serverManage, serverId);
    if (!stillManages.isOk) return stillManages;
    if (!stillManages.value) return err(notFound);
  }
  const updated = await withTenantTransaction(context, (transaction) =>
    writeServerUpdate(context, transaction, {
      serverId,
      ifMatch: input.ifMatch,
      attributes: input.document.data.attributes,
      current,
      requested,
      discovery,
    }),
  );
  if (!updated.isOk) return updated;
  const { row, messageIds } = updated.value;
  await applyRelationships(context, messageIds);
  return ok(createResourceResult({ status: 200, resource: serverResourceOf(row) }));
}
