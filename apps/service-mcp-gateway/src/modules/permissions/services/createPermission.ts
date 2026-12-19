import { err, type IResult, ok } from "@fundusstack/core";
import { OBJECT_PERMISSIONS } from "@fundusstack/mcp-gateway-authz";
import { createResourceResult, type OperationResult, type RequestError } from "@fundusstack/server";
import type { z } from "zod";
import { holdsObjectPermission } from "../../../services/holdsObjectPermission.ts";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { isForeignKeyViolation } from "../../../repositories/isForeignKeyViolation.ts";
import { isUniqueViolation } from "../../../repositories/isUniqueViolation.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { gatewayOutbox } from "../../../services/gatewayOutbox.ts";
import { outboxTransactionOf } from "../../../repositories/outboxTransactionOf.ts";
import { grantEventDataOf } from "./grantEventDataOf.ts";
import { permissionResourceOf } from "./permissionResourceOf.ts";
import { permissionExists } from "../errors/permissionExists.ts";
import { insertGrant } from "../repositories/insertGrant.ts";
import type { permissionsCreateDocumentSchema } from "../schemas/permissionsCreateDocumentSchema.ts";
import { subjectNotFound } from "../errors/subjectNotFound.ts";
import { applyRelationshipsInEffect } from "../../../services/applyRelationshipsInEffect.ts";
import { isSubjectInTenant } from "../../../services/isSubjectInTenant.ts";
import { queueGrantWrites } from "./queueGrantWrites.ts";
import { resolveGrantTarget } from "./resolveGrantTarget.ts";
import { createUuidV7 } from "../../../services/createUuidV7.ts";

/**
 * `createPermission`: grants a user, service account or team access to a
 * server or one tool of it. Needs `mcp_gateway/server#manage`
 * on the server; a server or tool that is missing, of another tenant or not
 * manageable is `404`, so nobody grants beyond what they manage. The subject
 * must belong to the tenant (`422` `subject_not_found`), and the same grant
 * exists once (`409` `permission_exists`). In one tenant transaction the
 * grant, `mcp-gateway.permission.granted` and the relationship write are
 * stored; the answer comes once SpiceDB applied it (`503` otherwise).
 *
 * @param context - The request's context.
 * @param document - The validated request document: access, subject, and the server or tool.
 * @returns The `201` answer with the grant's resource, or the `404`, `409`, `422`, `503` or other request error.
 */
export async function createPermission(
  context: IRequestContext,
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
  const manages = await holdsObjectPermission(context, OBJECT_PERMISSIONS.serverManage, serverId);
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
      includeSubteams: subject.shouldIncludeSubteams,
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
