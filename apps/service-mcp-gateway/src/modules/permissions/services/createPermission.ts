import { objectPermissions } from "@fundusstack/mcp-gateway-authz";
import { createResourceResult, type OperationResult } from "@fundusstack/server";
import type { z } from "zod";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { isForeignKeyViolation } from "../../../shared/database/isForeignKeyViolation.ts";
import { isUniqueViolation } from "../../../shared/database/isUniqueViolation.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { gatewayOutbox } from "../../../shared/outbox/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../shared/outbox/outboxTransactionOf.ts";
import { grantEventDataOf } from "../mappers/grantEventDataOf.ts";
import { permissionResourceOf } from "../mappers/permissionResourceOf.ts";
import { permissionExists } from "../permissionExists.ts";
import { insertGrant } from "../repositories/insertGrant.ts";
import type { permissionsCreateDocumentSchema } from "../schemas/permissionsCreateDocumentSchema.ts";
import { subjectNotFound } from "../subjectNotFound.ts";
import { applyRelationshipsInEffect } from "../../../shared/outbox/applyRelationshipsInEffect.ts";
import { isSubjectInTenant } from "../../../shared/access/isSubjectInTenant.ts";
import { queueGrantWrites } from "./queueGrantChange.ts";
import { resolveGrantTarget } from "./resolveGrantTarget.ts";
import { createUuidV7 } from "../../../shared/ids/createUuidV7.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";

/**
 * `createPermission`: grants a user, service account or team access to a
 * server or one tool of it. Needs `mcp_gateway/server#manage`
 * on the server; a server or tool that is missing, of another tenant or not
 * manageable is `404`, so nobody grants beyond what they manage. The subject
 * must belong to the tenant (`422` `subject_not_found`), and the same grant
 * exists once (`409` `permission_exists`). In one tenant transaction the
 * grant, `mcp-gateway.permission.granted` and the relationship write are
 * stored; the answer comes once SpiceDB applied it (`503` otherwise).
 */
export async function createPermission(
  context: RequestContext,
  document: z.output<typeof permissionsCreateDocumentSchema>,
): Promise<OperationResult> {
  const { attributes, relationships } = document.data;
  const target = await resolveGrantTarget(context, {
    serverId: relationships.server?.data.id,
    toolId: relationships.tool?.data.id,
  });
  const missing = relationships.tool === undefined ? "The server" : "The tool";
  if (
    target === undefined ||
    !valueOf(await holdsObjectPermission(context, objectPermissions.serverManage, target.serverId))
  ) {
    throw fundusErrorOf(notFoundError(missing));
  }
  const { subject } = attributes;
  if (!valueOf(await isSubjectInTenant(context, subject))) throw subjectNotFound();
  const { caller } = context;
  const granted = await withTenantTransactionThrowing(context, async (transaction) => {
    const row = await insertGrant(transaction, {
      id: createUuidV7(),
      serverId: target.serverId,
      toolId: target.toolId,
      access: attributes.access,
      subjectType: subject.type,
      subjectId: subject.id,
      includeSubteams: subject.includeSubteams,
      grantedByType: caller.principal.type,
      grantedById: caller.principal.id,
    });
    const outbox = outboxTransactionOf(transaction);
    await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.permission.granted",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: grantEventDataOf(row),
    });
    return { row, messageIds: await queueGrantWrites(outbox, [row]) };
  }).catch((error: unknown) => {
    if (isUniqueViolation(error, "permissions_grant_relationship")) throw permissionExists();
    // The server or tool was removed meanwhile.
    throw isForeignKeyViolation(error) ? fundusErrorOf(notFoundError(missing)) : error;
  });
  valueOf(await applyRelationshipsInEffect(context, granted.messageIds));
  return createResourceResult({ status: 201, resource: permissionResourceOf(granted.row) });
}
