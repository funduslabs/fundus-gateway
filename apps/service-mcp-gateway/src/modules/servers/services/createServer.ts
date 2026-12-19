import { err, type IResult, ok } from "@fundusstack/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
import type { z } from "zod";
import { holdsAnyTenantPermission } from "../../../services/holdsAnyTenantPermission.ts";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import { isUniqueViolation } from "../../../repositories/isUniqueViolation.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { decideApproval } from "../../../services/decideApproval.ts";
import { openApproval } from "../../../services/openApproval.ts";
import { requireProvisionedGateway } from "../../../services/requireProvisionedGateway.ts";
import { serverResourceOf } from "./serverResourceOf.ts";
import { insertDefinitionCheck } from "../repositories/insertDefinitionCheck.ts";
import { insertServer } from "../repositories/insertServer.ts";
import { insertTools } from "../../../repositories/insertTools.ts";
import { pinTools } from "../repositories/pinTools.ts";
import { prefixInUse } from "../repositories/prefixInUse.ts";
import { updateServerRow } from "../../../repositories/updateServerRow.ts";
import type { serversCreateDocumentSchema } from "../schemas/serversCreateDocumentSchema.ts";
import { serverApprovalPolicy } from "../../../constants/serverApprovalPolicy.ts";
import { serverPrefixTaken } from "../errors/serverPrefixTaken.ts";
import { applyRelationships } from "../../../services/applyRelationships.ts";
import { approvalSnapshotOf } from "../../../services/approvalSnapshotOf.ts";
import { approvalUpdatesOf } from "./approvalUpdatesOf.ts";
import { creationUpdatesOf } from "../../../services/creationUpdatesOf.ts";
import { discoverTools } from "../../../services/discoverTools.ts";
import { isPinnableDefinition } from "./isPinnableDefinition.ts";
import { newToolsOf } from "../../../services/newToolsOf.ts";
import { queueRelationshipChanges } from "../../../services/queueRelationshipChanges.ts";
import { createUuidV7 } from "../../../services/createUuidV7.ts";
import { registrationOf } from "./registrationOf.ts";

/**
 * `createServer`: registers a remote MCP server and takes a first
 * snapshot of its tools. Needs `mcp-gateway.manage_servers` and the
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
 * holds `mcp-gateway.approve_servers`, the request is approved on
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
): Promise<IResult<OperationResult, RequestError>> {
  const permitted = await requireTenantPermission(context, PERMISSIONS.manageServers);
  if (!permitted.isOk) return permitted;
  const registration = registrationOf(context, document.data.attributes);
  if (!registration.isOk) return registration;
  const attributes = registration.value;
  const { caller } = context;
  // Checked before the upstream server is called; the insert checks the prefix again.
  const checked = await withTenantTransaction(context, async (transaction) => {
    const provisioned = await requireProvisionedGateway(transaction);
    if (!provisioned.isOk) return provisioned;
    return (await prefixInUse(transaction, attributes.prefix)) ? err(serverPrefixTaken()) : ok(undefined);
  });
  if (!checked.isOk) return checked;
  const discovered = await discoverTools(context, attributes);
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
  if (!approving.isOk) return approving;
  const mayApprove = approving.value;
  const serverId = createUuidV7();
  const actor = { type: caller.principal.type, id: caller.principal.id };
  const registered = await withTenantTransaction(context, async (transaction) => {
    const inserted = await insertServer(transaction, {
      id: serverId,
      name: attributes.name,
      description: attributes.description,
      url: attributes.url,
      prefix: attributes.prefix,
      ownerType: attributes.owner.type,
      ownerId: attributes.owner.id,
      credentialMode: attributes.credentialMode,
      oauthIssuer: attributes.oauth?.issuer ?? null,
      oauthScopes: attributes.oauth?.scopes ? [...attributes.oauth.scopes] : null,
      status: discovery.kind === "discovered" ? "pending_approval" : "discovery_pending",
      discoveryNextStep: discovery.kind === "pending" ? discovery.nextStep : null,
      discoveredAt: discovery.kind === "discovered" ? new Date() : null,
      templateId: attributes.template?.id ?? null,
      templateVersion: attributes.template?.version ?? null,
      registeredByType: caller.principal.type,
      registeredById: caller.principal.id,
    });
    if (!inserted.isOk) return inserted;
    let row = inserted.value;
    const tools = discovery.kind === "discovered" ? newToolsOf(row, discovery.tools, new Set()) : [];
    await insertTools(transaction, tools);
    await insertDefinitionCheck(transaction, {
      serverId,
      intervalMs: context.config.definitionChecks.interval,
      isChecked: discovery.kind === "discovered",
    });
    const outbox = outboxTransactionOf(transaction);
    const emitted = await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.server.registered",
      actor,
      data: { serverId },
    });
    if (!emitted.isOk) return emitted;
    let isApproved = false;
    if (discovery.kind === "discovered") {
      const opened = await openApproval(transaction, {
        subjectType: "servers",
        subjectId: serverId,
        requester: actor,
        reason: "The server was registered.",
        policy: serverApprovalPolicy,
        ...approvalSnapshotOf(row, tools),
      });
      if (!opened.isOk) return opened;
      const approval = opened.value;
      const decision = mayApprove
        ? await decideApproval(transaction, {
            row: approval,
            approver: actor,
            outcome: "approved",
            reason: undefined,
          })
        : ok(undefined);
      if (!decision.isOk) return decision;
      const decided = decision.value;
      // With more than one required approval, the registrant's approval is recorded and the server still waits.
      if (decided?.change.kind === "approved") {
        isApproved = true;
        await pinTools(
          transaction,
          tools.map((tool) => tool.id),
        );
        const approvedRow = await updateServerRow(transaction, { serverId, changes: { status: "approved" } });
        if (!approvedRow.isOk) return approvedRow;
        row = approvedRow.value;
        const emitted2 = await gatewayOutbox.emitEvent(outbox, {
          type: "mcp-gateway.server.approved",
          actor,
          data: {
            serverId,
            approvalId: approval.id,
            isSelfApproved: decided.change.decision?.byRequester === true,
          },
        });
        if (!emitted2.isOk) return emitted2;
      }
    }
    const toolIds = tools.map((tool) => tool.id);
    const messageIds = await queueRelationshipChanges(outbox, {
      tenantId: caller.tenantId,
      serverId,
      writes: [
        ...creationUpdatesOf({ tenantId: caller.tenantId, serverId, shouldCreateServer: true, toolIds }),
        ...(isApproved ? approvalUpdatesOf({ tenantId: caller.tenantId, serverId, toolIds }) : []),
      ],
      removedToolIds: [],
      isServerRemoved: false,
      isApprovalWithdrawn: false,
    });
    return ok({ row, messageIds });
  });
  if (!registered.isOk) {
    return isUniqueViolation(registered.error.cause, "servers_server_prefix")
      ? err(serverPrefixTaken())
      : registered;
  }
  const { row, messageIds } = registered.value;
  await applyRelationships(context, messageIds);
  return ok(createResourceResult({ status: 201, resource: serverResourceOf(row) }));
}
