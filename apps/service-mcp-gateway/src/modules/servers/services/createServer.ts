import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { holdsAnyTenantPermission } from "../../../services/holdsAnyTenantPermission.ts";
import { requireFeature } from "../../../services/requireFeature.ts";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import { isUniqueViolation } from "../../../repositories/isUniqueViolation.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IDiscovery } from "../../../interfaces/IDiscovery.ts";
import type { IServerRegistration } from "../interfaces/IServerRegistration.ts";
import { requireProvisionedGateway } from "../../../services/requireProvisionedGateway.ts";
import { serverResourceOf } from "./serverResourceOf.ts";
import { prefixInUse } from "../repositories/prefixInUse.ts";
import type { serversCreateDocumentSchema } from "../schemas/serversCreateDocumentSchema.ts";
import { serverPrefixTaken } from "../errors/serverPrefixTaken.ts";
import { applyRelationships } from "../../../services/applyRelationships.ts";
import { discoverTools } from "../../../services/discoverTools.ts";
import { isPinnableDefinition } from "./isPinnableDefinition.ts";
import { createUuidV7 } from "../../../services/createUuidV7.ts";
import { registrationOf } from "./registrationOf.ts";
import { registerServer } from "./registerServer.ts";

/**
 * `createServer`: registers a remote MCP server and takes a first
 * snapshot of its tools. Needs `mcp-gateway.manage_servers`, the
 * feature `connect_servers`, which is off in demos (`requireFeature`), and the
 * tenant's provisioned gateway (`409` `gateway_not_provisioned`); the prefix
 * is unique per tenant (`409` `server_prefix_taken`). The tool discovery
 * runs before anything is written, outside the transaction: a server whose
 * URL the gateway may not call, or that does not list its tools, is not
 * registered (`422`), one that wants a credential it does not have yet is
 * registered as `discovery_pending`. In one tenant transaction the server,
 * its tools, `mcp-gateway.server.registered` and the creation of their
 * SpiceDB objects are written. A discovered server gets an
 * approval request and is `pending_approval`, so nothing of
 * it is available until it is approved; when the registering principal
 * holds `mcp-gateway.approve_servers`, no definition has a finding
 * (`definitionFindingsOf`) and the tenant does not ask for a second person
 * (`openServerApproval`), the request is approved on
 * registration, the server is `approved` and `mcp-gateway.server.approved`
 * says it was approved by its requester, with its tools'
 * definitions pinned. The server's definition checks are
 * scheduled. After the commit the relationships are applied
 * right away. With a catalog template, the template gives the URL and the
 * credential mode with its OAuth setup and the defaults of
 * name, description and prefix; the rest is the same.
 *
 * @param context - The request, with the caller who registers and whose permissions are checked.
 * @param document - The parsed `servers` document with the server's attributes or its template.
 * @returns The `201` result with the server's resource, or the `403`, `409`, `422` or write error.
 */
export async function createServer(
  context: IRequestContext,
  document: z.output<typeof serversCreateDocumentSchema>,
): Promise<IResult<IOperationResult, IRequestError>> {
  const permitted = await requireTenantPermission(context, PERMISSIONS.manageServers);
  if (!permitted.isOk) return permitted;
  const available = await requireFeature(context, "connect_servers");
  if (!available.isOk) return available;
  const registration = registrationOf(context, document.data.attributes);
  if (!registration.isOk) return registration;
  const attributes = registration.value;
  const checked = await checkRegistrable(context, attributes.prefix);
  if (!checked.isOk) return checked;
  const discovered = await discoveryOf(context, attributes);
  if (!discovered.isOk) return discovered;
  const { discovery, canApprove } = discovered.value;
  const serverId = createUuidV7();
  const registered = await withTenantTransaction(context, (transaction) =>
    registerServer(transaction, context, {
      serverId,
      registration: attributes,
      discovery,
      canApprove,
    }),
  );
  if (!registered.isOk) {
    return isUniqueViolation(registered.error.cause, "servers_server_prefix")
      ? err(serverPrefixTaken())
      : registered;
  }
  const { row, messageIds } = registered.value;
  await applyRelationships(context, messageIds);
  return ok(createResourceResult({ status: 201, resource: serverResourceOf(row) }));
}

/**
 * Checks before the upstream server is called that the tenant's gateway is provisioned and the prefix free; the
 * insert checks the prefix again.
 *
 * @param context - The request, with the caller's tenant.
 * @param prefix - The prefix of the new server.
 * @returns Nothing, or the `409` or read error.
 */
function checkRegistrable(context: IRequestContext, prefix: string): Promise<IResult<void, IRequestError>> {
  return withTenantTransaction(context, async (transaction) => {
    const provisioned = await requireProvisionedGateway(transaction);
    if (!provisioned.isOk) return provisioned;
    return (await prefixInUse(transaction, prefix)) ? err(serverPrefixTaken()) : ok(undefined);
  });
}

/**
 * The tool discovery of a new server and whether the registrant approves it on registration: only when they hold
 * `mcp-gateway.approve_servers` and every tool's schema can be pinned. The discovery may take long, so the
 * permission to manage servers is checked again after it.
 *
 * @param context - The request, with the caller whose permissions are checked.
 * @param registration - The server's URL and credential mode.
 * @returns The discovery and whether the registrant approves the server, or the `403` or `422` error.
 */
async function discoveryOf(
  context: IRequestContext,
  registration: IServerRegistration,
): Promise<IResult<{ readonly discovery: IDiscovery; readonly canApprove: boolean }, IRequestError>> {
  const discovered = await discoverTools(context, registration);
  if (!discovered.isOk) return discovered;
  const discovery = discovered.value;
  // The discovery may take long; a permission revoked meanwhile must not let the registration through.
  const stillPermitted = await requireTenantPermission(context, PERMISSIONS.manageServers);
  if (!stillPermitted.isOk) return stillPermitted;
  // A schema the gateway cannot pin leaves the server waiting for an approver, who rejects it.
  const pinnable = discovery.kind === "discovered" && discovery.tools.every(isPinnableDefinition);
  const approving = pinnable
    ? await holdsAnyTenantPermission(context, [PERMISSIONS.approveServers])
    : ok(false);
  return approving.isOk ? ok({ discovery, canApprove: approving.value }) : approving;
}
