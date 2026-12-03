import { createId } from "@funduslabs/core";
import { eventPrefix, idPrefixes, permissions } from "@funduslabs/mcp-gateway-contracts";
import { createResourceResult, type OperationResult } from "@funduslabs/server";
import type { z } from "zod";
import { holdsAnyTenantPermission } from "../../../shared/access/holdsAnyTenantPermission.ts";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { isUniqueViolation } from "../../../shared/database/isUniqueViolation.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { decideApproval, openApproval } from "../../approvals/index.ts";
import { requireProvisionedGateway } from "../../gateway/index.ts";
import type { TemplateRegistration } from "../../templates/index.ts";
import { resolveTemplateRegistration } from "../../templates/index.ts";
import { serverResourceOf } from "../mappers/serverResourceOf.ts";
import { insertDefinitionCheck } from "../repositories/insertDefinitionCheck.ts";
import { insertServer } from "../repositories/insertServer.ts";
import { insertTools } from "../repositories/insertTools.ts";
import { pinTools } from "../repositories/pinTools.ts";
import { prefixInUse } from "../repositories/prefixInUse.ts";
import { updateServerRow } from "../repositories/updateServerRow.ts";
import type { serversCreateDocumentSchema } from "../schemas/serversCreateDocumentSchema.ts";
import { serverApprovalPolicy } from "../serverApprovalPolicy.ts";
import type { credentialModes } from "../serverConstants.ts";
import { serverPrefixTaken } from "../serverPrefixTaken.ts";
import { applyRelationships } from "./applyRelationships.ts";
import { approvalSnapshotOf } from "./approvalSnapshotOf.ts";
import { approvalUpdatesOf } from "./approvalUpdatesOf.ts";
import { creationUpdatesOf } from "./creationUpdatesOf.ts";
import { discoverTools } from "./discoverTools.ts";
import { isPinnableDefinition } from "./isPinnableDefinition.ts";
import { newToolsOf } from "./newToolsOf.ts";
import { queueRelationshipChanges } from "./queueRelationshipChanges.ts";

/** The registration as requested, with what a template gives filled in. */
function registrationOf(
  context: RequestContext,
  requested: z.output<typeof serversCreateDocumentSchema>["data"]["attributes"],
): {
  readonly name: string;
  readonly description: string;
  readonly url: string;
  readonly prefix: string;
  readonly owner: typeof requested.owner;
  readonly credentialMode: (typeof credentialModes)[number];
  readonly oauth: TemplateRegistration["oauth"];
  readonly template: TemplateRegistration["template"] | undefined;
} {
  const fromTemplate =
    requested.template === undefined
      ? undefined
      : resolveTemplateRegistration(context.templates, requested.template);
  // The document schema requires these without a template.
  const url = fromTemplate?.url ?? requested.url ?? "";
  return {
    name: requested.name ?? fromTemplate?.name ?? "",
    description: requested.description ?? fromTemplate?.description ?? "",
    url,
    prefix: requested.prefix ?? fromTemplate?.prefix ?? "",
    owner: requested.owner,
    credentialMode: fromTemplate?.credentialMode ?? requested.credentialMode ?? "none",
    oauth: fromTemplate?.oauth ?? null,
    template: fromTemplate?.template,
  };
}

/**
 * `registerServer`: registers a remote MCP server and takes a first
 * snapshot of its tools. Needs `mcp_gateway.manage_servers` and the
 * tenant's provisioned gateway (`409` `gateway_not_provisioned`); the prefix
 * is unique per tenant (`409` `server_prefix_taken`). The tool discovery
 * runs before anything is written, outside the transaction: a server whose
 * URL the gateway may not call, or that does not list its tools, is not
 * registered (`422`), one that wants a credential it does not have yet is
 * registered as `discovery_pending`. In one tenant transaction the server,
 * its tools, `mcp_gateway.server_registered` and the creation of their
 * SpiceDB objects (ADR 0001 §2) are written. A discovered server gets an
 * approval request (ADR 0009 §1) and is `pending_approval`, so nothing of
 * it is available until it is approved; when the registering principal
 * holds `mcp_gateway.approve_servers`, the request is approved on
 * registration, the server is `approved` and `mcp_gateway.server_approved`
 * says it was approved by its requester (ADR 0009 §2), with its tools'
 * definitions pinned (ADR 0013 §2). The server's definition checks are
 * scheduled (ADR 0013 §4). After the commit the relationships are applied
 * right away. With a catalog template, the template gives the URL and the
 * credential mode with its OAuth setup (ADR 0025 §1) and the defaults of
 * name, description and prefix (ADR 0010 §5); the rest is the same.
 */
export async function registerServer(
  context: RequestContext,
  document: z.output<typeof serversCreateDocumentSchema>,
): Promise<OperationResult> {
  await requireTenantPermission(context, permissions.manageServers);
  const attributes = registrationOf(context, document.data.attributes);
  const { caller } = context;
  // Checked before the upstream server is called; the insert checks the prefix again.
  await withTenantTransaction(context, async (transaction) => {
    await requireProvisionedGateway(transaction);
    if (await prefixInUse(transaction, attributes.prefix)) throw serverPrefixTaken();
  });
  const discovery = await discoverTools(context, attributes);
  // The discovery may take long; a permission revoked meanwhile must not let the registration through.
  await requireTenantPermission(context, permissions.manageServers);
  // A schema the gateway cannot pin (ADR 0002 §7.4) leaves the server waiting for an approver, who rejects it.
  const mayApprove =
    discovery.kind === "discovered" &&
    discovery.tools.every(isPinnableDefinition) &&
    (await holdsAnyTenantPermission(context, [permissions.approveServers]));
  const serverId = createId(idPrefixes.server);
  const actor = { type: caller.principal.type, id: caller.principal.id };
  const registered = await withTenantTransaction(context, async (transaction) => {
    let row = await insertServer(transaction, {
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
    const tools = discovery.kind === "discovered" ? newToolsOf(row, discovery.tools, new Set()) : [];
    await insertTools(transaction, tools);
    await insertDefinitionCheck(transaction, {
      serverId,
      intervalMs: context.config.definitionChecks.interval,
      checked: discovery.kind === "discovered",
    });
    const outbox = outboxTransactionOf(transaction);
    await gatewayOutbox.emitEvent(outbox, {
      type: `${eventPrefix}.server_registered`,
      actor,
      data: { serverId },
    });
    let approved = false;
    if (discovery.kind === "discovered") {
      const approval = await openApproval(transaction, {
        subjectType: "servers",
        subjectId: serverId,
        requester: actor,
        reason: "The server was registered.",
        policy: serverApprovalPolicy,
        ...approvalSnapshotOf(row, tools),
      });
      const decided = mayApprove
        ? await decideApproval(transaction, {
            row: approval,
            approver: actor,
            outcome: "approved",
            reason: undefined,
          })
        : undefined;
      // With more than one required approval, the registrant's approval is recorded and the server still waits.
      if (decided?.change.kind === "approved") {
        approved = true;
        await pinTools(
          transaction,
          tools.map((tool) => tool.id),
        );
        row = await updateServerRow(transaction, { serverId, changes: { status: "approved" } });
        await gatewayOutbox.emitEvent(outbox, {
          type: `${eventPrefix}.server_approved`,
          actor,
          data: {
            serverId,
            approvalId: approval.id,
            selfApproved: decided.change.decision?.byRequester === true,
          },
        });
      }
    }
    const toolIds = tools.map((tool) => tool.id);
    const messageIds = await queueRelationshipChanges(outbox, {
      tenantId: caller.tenantId,
      serverId,
      writes: [
        ...creationUpdatesOf({ tenantId: caller.tenantId, serverId, withServer: true, toolIds }),
        ...(approved ? approvalUpdatesOf({ tenantId: caller.tenantId, serverId, toolIds }) : []),
      ],
      removedToolIds: [],
      serverRemoved: false,
      approvalWithdrawn: false,
    });
    return { row, messageIds };
  }).catch((error: unknown) => {
    throw isUniqueViolation(error, "servers_server_prefix") ? serverPrefixTaken() : error;
  });
  await applyRelationships(context, registered.messageIds);
  return createResourceResult({ status: 201, resource: serverResourceOf(registered.row) });
}
