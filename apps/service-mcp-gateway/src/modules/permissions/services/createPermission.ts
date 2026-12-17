import { err, type IResult, ok } from "@fundusstack/core";
import { objectPermissions } from "@fundusstack/mcp-gateway-authz";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
import type { z } from "zod";
import { holdsObjectPermission } from "../../../shared/access/holdsObjectPermission.ts";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { isForeignKeyViolation } from "../../../shared/database/isForeignKeyViolation.ts";
import { isUniqueViolation } from "../../../shared/database/isUniqueViolation.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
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
): Promise<IResult<OperationResult, RequestError>> {
  const { attributes, relationships } = document.data;
  const target = await resolveGrantTarget(context, {
    serverId: relationships.server?.data.id,
    toolId: relationships.tool?.data.id,
  });
  if (!target.isOk) return target;
  const missing = notFoundError(relationships.tool === undefined ? "The server" : "The tool");
  if (target.value === undefined) return err(missing);
  const { serverId, toolId } = target.value;
  const manages = await holdsObjectPermission(context, objectPermissions.serverManage, serverId);
  if (!manages.isOk) return manages;
  if (!manages.value) return err(missing);
  const { subject } = attributes;
  const inTenant = await isSubjectInTenant(context, subject);
  if (!inTenant.isOk) return inTenant;
  if (!inTenant.value) return err(subjectNotFound());
  const { caller } = context;
  const granted = await withTenantTransaction(context, async (transaction) => {
    const rowWritten = await insertGrant(transaction, {
      id: createUuidV7(),
      serverId,
      toolId,
      access: attributes.access,
      subjectType: subject.type,
      subjectId: subject.id,
      includeSubteams: subject.includeSubteams,
      grantedByType: caller.principal.type,
      grantedById: caller.principal.id,
    });
    if (!rowWritten.isOk) return rowWritten;
    const row = rowWritten.value;
    const outbox = outboxTransactionOf(transaction);
    const emitted = await gatewayOutbox.emitEvent(outbox, {
      type: "mcp-gateway.permission.granted",
      actor: { type: caller.principal.type, id: caller.principal.id },
      data: grantEventDataOf(row),
    });
    if (!emitted.isOk) return emitted;
    return ok({ row, messageIds: await queueGrantWrites(outbox, [row]) });
  });
  if (!granted.isOk) {
    if (isUniqueViolation(granted.error.cause, "permissions_grant_relationship"))
      return err(permissionExists());
    // The server or tool was removed meanwhile.
    return isForeignKeyViolation(granted.error.cause) ? err(missing) : granted;
  }
  const applied = await applyRelationshipsInEffect(context, granted.value.messageIds);
  if (!applied.isOk) return applied;
  return ok(createResourceResult({ status: 201, resource: permissionResourceOf(granted.value.row) }));
}
