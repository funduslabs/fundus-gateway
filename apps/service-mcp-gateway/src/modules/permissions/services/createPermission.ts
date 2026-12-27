import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { OBJECT_PERMISSIONS } from "@fundusstack/mcp-gateway-authz";
import {
  createResourceResult,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { holdsObjectPermission } from "../../../services/holdsObjectPermission.ts";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { isForeignKeyViolation } from "../../../repositories/isForeignKeyViolation.ts";
import { isUniqueViolation } from "../../../repositories/isUniqueViolation.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import type { IGrantRow } from "../../../interfaces/IGrantRow.ts";
import type { IGrantTarget } from "../interfaces/IGrantTarget.ts";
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
 * Stores the grant, emits `mcp-gateway.permission.granted` and queues the relationship write.
 *
 * @param context - The request's context, with the caller.
 * @param input - The server or tool and the validated attributes: access and subject.
 * @returns The new row and the queued messages, or the error of the transaction.
 */
function grant(
  context: IRequestContext,
  input: {
    readonly target: IGrantTarget;
    readonly attributes: z.output<typeof permissionsCreateDocumentSchema>["data"]["attributes"];
  },
): Promise<IResult<{ readonly row: IGrantRow; readonly messageIds: string[] }, IRequestError>> {
  const { attributes } = input;
  const { subject } = attributes;
  const { caller } = context;
  return withTenantTransaction(context, async (transaction) => {
    const rowWritten = await insertGrant(transaction, {
      id: createUuidV7(),
      serverId: input.target.serverId,
      toolId: input.target.toolId,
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
}

/**
 * The error of a failed grant: the same grant stored meanwhile is `409`
 * `permission_exists`, a server or tool removed meanwhile `404`.
 *
 * @param error - The error of the transaction.
 * @param missing - The `404` of the server or tool.
 * @returns The refusal, or the error itself.
 */
function grantErrorOf(error: IRequestError, missing: IRequestError): IRequestError {
  if (isUniqueViolation(error.cause, "permissions_grant_relationship")) return permissionExists();
  return isForeignKeyViolation(error.cause) ? missing : error;
}

/**
 * The server or tool to grant access to, which the caller must manage
 * (`mcp_gateway/server#manage`); `404` when it is missing, of another tenant or not manageable.
 *
 * @param context - The request's context.
 * @param relationships - The request document's server or tool.
 * @param missing - The `404` of the server or tool.
 * @returns The target, or the `404` or other error.
 */
async function manageableTargetOf(
  context: IRequestContext,
  relationships: z.output<typeof permissionsCreateDocumentSchema>["data"]["relationships"],
  missing: IRequestError,
): Promise<IResult<IGrantTarget, IRequestError>> {
  const target = await resolveGrantTarget(context, {
    serverId: relationships.server?.data.id,
    toolId: relationships.tool?.data.id,
  });
  if (!target.isOk) return target;
  if (target.value === undefined) return err(missing);
  const manages = await holdsObjectPermission(
    context,
    OBJECT_PERMISSIONS.serverManage,
    target.value.serverId,
  );
  if (!manages.isOk) return manages;
  if (!manages.value) return err(missing);
  return ok(target.value);
}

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
): Promise<IResult<IOperationResult, IRequestError>> {
  const { attributes, relationships } = document.data;
  const missing = notFoundError(relationships.tool === undefined ? "The server" : "The tool");
  const target = await manageableTargetOf(context, relationships, missing);
  if (!target.isOk) return target;
  const inTenant = await isSubjectInTenant(context, attributes.subject);
  if (!inTenant.isOk) return inTenant;
  if (!inTenant.value) return err(subjectNotFound());
  const granted = await grant(context, { target: target.value, attributes });
  if (!granted.isOk) return err(grantErrorOf(granted.error, missing));
  const applied = await applyRelationshipsInEffect(context, granted.value.messageIds);
  if (!applied.isOk) return applied;
  return ok(createResourceResult({ status: 201, resource: permissionResourceOf(granted.value.row) }));
}
