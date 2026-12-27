import { PERMISSIONS } from "@fundusstack/gateway-sdk/contracts";
import { SCHEMA_TYPES } from "../../../constants/SCHEMA_TYPES.ts";
import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IOperationResult, IRequestError } from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { productPlatformClientOf } from "../../../services/productPlatformClientOf.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { findTool } from "../../../repositories/findTool.ts";
import { SERVER_GRANT_RELATIONS } from "../constants/SERVER_GRANT_RELATIONS.ts";
import { TOOL_GRANT_RELATION } from "../constants/TOOL_GRANT_RELATION.ts";
import type { CALLER_TYPES } from "../constants/CALLER_TYPES.ts";
import type { toolPermissionChecksDocumentSchema } from "../schemas/toolPermissionChecksDocumentSchema.ts";
import type { getToolPermissionCheckQuerySchema } from "../schemas/getToolPermissionCheckQuerySchema.ts";
import { canReadPermissions } from "./canReadPermissions.ts";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

/**
 * Evaluates, with the gateway's own credential and fully consistent, the
 * checks of a `tools/call` and the grant on their own: `gateway#admitted`,
 * `tool#available`, the tool's and the server's grant, `tool#call` and `tool#admit`.
 *
 * @param context - The request's context.
 * @param input - The tool's and its server's IDs and the subject as SpiceDB names it.
 * @returns The results in that order, or the error of the evaluation.
 */
async function evaluateChecks(
  context: IRequestContext,
  input: { readonly toolId: string; readonly serverId: string; readonly subject: string },
): Promise<IResult<readonly boolean[], IRequestError>> {
  const { subject } = input;
  const toolObject = `${SCHEMA_TYPES.tool}:${input.toolId}`;
  const evaluated = await productPlatformClientOf(context).authz.evaluate({
    checks: [
      { resource: `${SCHEMA_TYPES.gateway}:${context.caller.tenantId}`, permission: "admitted", subject },
      { resource: toolObject, permission: "available", subject },
      { resource: toolObject, permission: TOOL_GRANT_RELATION, subject },
      {
        resource: `${SCHEMA_TYPES.server}:${input.serverId}`,
        permission: SERVER_GRANT_RELATIONS.tools,
        subject,
      },
      { resource: toolObject, permission: "call", subject },
      { resource: toolObject, permission: "admit", subject },
    ],
    consistency: { kind: "full" },
  });
  if (!evaluated.isOk) return err(requestErrorOfStack(evaluated.error));
  return ok(evaluated.value);
}

/**
 * The attributes of the check from the results: PostgreSQL first, as on the
 * call path, so a tool whose pinned definition is not the listed one is
 * withheld; observe mode admits without `tool#call` only while PostgreSQL says so too.
 *
 * @param results - The results of `evaluateChecks`, in its order.
 * @param input - Whether the tool is pinned, whether its server is observed, and the subject.
 * @returns The attributes of the `tool-permission-checks` resource.
 */
function attributesOf(
  results: readonly boolean[],
  input: {
    readonly isPinned: boolean;
    readonly isObserved: boolean;
    readonly subject: { readonly type: (typeof CALLER_TYPES)[number]; readonly id: string };
  },
): z.input<typeof toolPermissionChecksDocumentSchema>["data"]["attributes"] {
  const [admitted, available, toolGrant, serverGrant, call, admit] = results;
  const { isPinned } = input;
  return {
    subject: input.subject,
    isAllowed: isPinned && (call === true || (input.isObserved && admit === true)),
    canCall: isPinned && call === true,
    isGranted: toolGrant === true || serverGrant === true,
    isAvailable: isPinned && available === true,
    isAdmitted: admitted === true,
  };
}

/**
 * `getToolPermissionCheck`: whether a person or agent may call a tool now, and
 * if not, why: the same checks as a `tools/call` and the grant
 * on their own, in one fully consistent evaluation, so a grant or
 * revocation shows on the next check. A tool whose listed definition is not
 * its approved, pinned one is not available, whatever SpiceDB holds yet, and observe mode widens `isAllowed` only while the server's
 * record is observed too. Needs `gateway.manage_servers`
 * (`403`, before the tool is looked up); a tool that is missing or of
 * another tenant is `404`. The
 * gateway asks with its own credential, since the caller asks about
 * someone else of the tenant.
 *
 * @param context - The request's context.
 * @param input - The tool's ID and the validated query naming the subject's type and ID.
 * @returns The `200` answer with the `tool-permission-checks` resource, or the `403`, `404` or other request error.
 */
export async function getToolPermissionCheck(
  context: IRequestContext,
  input: { readonly toolId: string; readonly query: z.output<typeof getToolPermissionCheckQuerySchema> },
): Promise<IResult<IOperationResult, IRequestError>> {
  const readable = await canReadPermissions(context);
  if (!readable.isOk) return readable;
  if (!readable.value) return err(permissionMissingError([PERMISSIONS.manageServers]));
  const found = await withTenantTransaction(context, async (transaction) => {
    const tool = await findTool(transaction, input.toolId);
    if (tool === undefined) return err(notFoundError("The tool"));
    return ok({ tool, server: await findServer(transaction, { serverId: tool.serverId }) });
  });
  if (!found.isOk) return found;
  const { tool, server } = found.value;
  const { subjectType, subjectId } = input.query;
  const evaluated = await evaluateChecks(context, {
    toolId: tool.id,
    serverId: tool.serverId,
    subject: `${subjectType}:${subjectId}`,
  });
  if (!evaluated.isOk) return evaluated;
  const attributes = attributesOf(evaluated.value, {
    isPinned: tool.status === "approved",
    isObserved: server?.isObserved === true,
    subject: { type: subjectType, id: subjectId },
  });
  return ok({
    status: 200,
    document: {
      data: {
        type: "tool-permission-checks",
        id: `${tool.id}:${subjectId}`,
        attributes,
        relationships: { tool: { data: { type: "tools", id: tool.id } } },
      },
    },
  });
}
