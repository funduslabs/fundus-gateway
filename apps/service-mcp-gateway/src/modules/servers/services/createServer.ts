import { err, type IResult, ok } from "@fundusstack/core";
import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
import type { z } from "zod";
import { holdsAnyTenantPermission } from "../../../shared/access/holdsAnyTenantPermission.ts";
import { requireTenantPermission } from "../../../shared/access/requireTenantPermission.ts";
import { isUniqueViolation } from "../../../shared/database/isUniqueViolation.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { decideApproval } from "../../approvals/services/decideApproval.ts";
import { openApproval } from "../../approvals/services/openApproval.ts";
import { requireProvisionedGateway } from "../../gateway/services/requireProvisionedGateway.ts";
import type { TemplateRegistration } from "../../templates/interfaces/TemplateRegistration.ts";
import { resolveTemplateRegistration } from "../../templates/services/resolveTemplateRegistration.ts";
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
import { createUuidV7 } from "../../../shared/ids/createUuidV7.ts";

/** The registration as requested, with what a template gives filled in. */
function registrationOf(
  context: RequestContext,
  requested: z.output<typeof serversCreateDocumentSchema>["data"]["attributes"],
): IResult<
  {
    readonly name: string;
    readonly description: string;
    readonly url: string;
    readonly prefix: string;
    readonly owner: typeof requested.owner;
    readonly credentialMode: (typeof credentialModes)[number];
    readonly oauth: TemplateRegistration["oauth"];
    readonly template: TemplateRegistration["template"] | undefined;
  },
  RequestError
> {
  const resolved =
    requested.template === undefined
      ? ok(undefined)
      : resolveTemplateRegistration(context.templates, requested.template);
  if (!resolved.isOk) return resolved;
  const fromTemplate = resolved.value;
  // The document schema requires these without a template.
  const url = fromTemplate?.url ?? requested.url ?? "";
  return ok({
    name: requested.name ?? fromTemplate?.name ?? "",
    description: requested.description ?? fromTemplate?.description ?? "",
    url,
    prefix: requested.prefix ?? fromTemplate?.prefix ?? "",
    owner: requested.owner,
    credentialMode: fromTemplate?.credentialMode ?? requested.credentialMode ?? "none",
    oauth: fromTemplate?.oauth ?? null,
    template: fromTemplate?.template,
  });
}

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
 */
export async function createServer(
  context: RequestContext,
  document: z.output<typeof serversCreateDocumentSchema>,
): Promise<IResult<OperationResult, RequestError>> {
  const permitted = await requireTenantPermission(context, permissions.manageServers);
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
  const stillPermitted = await requireTenantPermission(context, permissions.manageServers);
  if (!stillPermitted.isOk) return stillPermitted;
  // A schema the gateway cannot pin leaves the server waiting for an approver, who rejects it.
  const pinnable = discovery.kind === "discovered" && discovery.tools.every(isPinnableDefinition);
  const approving = pinnable
    ? await holdsAnyTenantPermission(context, [permissions.approveServers])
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
      checked: discovery.kind === "discovered",
    });
    const outbox = outboxTransactionOf(transaction);
    const emitted = await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.server.registered",
      actor,
      data: { serverId },
    });
    if (!emitted.isOk) return emitted;
    let approved = false;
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
        approved = true;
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
            selfApproved: decided.change.decision?.byRequester === true,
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
        ...creationUpdatesOf({ tenantId: caller.tenantId, serverId, withServer: true, toolIds }),
        ...(approved ? approvalUpdatesOf({ tenantId: caller.tenantId, serverId, toolIds }) : []),
      ],
      removedToolIds: [],
      serverRemoved: false,
      approvalWithdrawn: false,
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
