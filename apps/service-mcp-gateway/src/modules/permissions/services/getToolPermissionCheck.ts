import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { schemaTypes } from "@fundusstack/mcp-gateway-authz";
import { err, type IResult, ok } from "@fundusstack/core";
import type { OperationResult, RequestError } from "@fundusstack/server";
import type { z } from "zod";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { productPlatformClientOf } from "../../../services/productPlatformClientOf.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { RequestContext } from "../../../interfaces/RequestContext.ts";
import { findServer } from "../../servers/repositories/findServer.ts";
import { findTool } from "../../servers/repositories/findTool.ts";
import { serverGrantRelations } from "../constants/serverGrantRelations.ts";
import { toolGrantRelation } from "../constants/toolGrantRelation.ts";
import type { getToolPermissionCheckQuerySchema } from "../schemas/getToolPermissionCheckQuerySchema.ts";
import { canReadPermissions } from "./canReadPermissions.ts";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";
import { requestErrorOfStack } from "../../../errors/requestErrorOfStack.ts";

/**
 * `getToolPermissionCheck`: whether a person or agent may call a tool now, and
 * if not, why: the same checks as a `tools/call` and the grant
 * on their own, in one fully consistent evaluation, so a grant or
 * revocation shows on the next check. A tool whose listed definition is not
 * its approved, pinned one is not available, whatever SpiceDB holds yet, and observe mode widens `allowed` only while the server's
 * record is observed too. Needs `mcp-gateway.manage_servers`
 * (`403`, before the tool is looked up); a tool that is missing or of
 * another tenant is `404`. The
 * gateway asks with its own credential, since the caller asks about
 * someone else of the tenant.
 */
export async function getToolPermissionCheck(
  context: RequestContext,
  input: { readonly toolId: string; readonly query: z.output<typeof getToolPermissionCheckQuerySchema> },
): Promise<IResult<OperationResult, RequestError>> {
  const readable = await canReadPermissions(context);
  if (!readable.isOk) return readable;
  if (!readable.value) return err(permissionMissingError([permissions.manageServers]));
  const found = await withTenantTransaction(context, async (transaction) => {
    const tool = await findTool(transaction, input.toolId);
    if (tool === undefined) return err(notFoundError("The tool"));
    return ok({ tool, server: await findServer(transaction, { serverId: tool.serverId }) });
  });
  if (!found.isOk) return found;
  const { tool, server } = found.value;
  const { subjectType, subjectId } = input.query;
  const subject = `${subjectType}:${subjectId}`;
  const toolObject = `${schemaTypes.tool}:${tool.id}`;
  const evaluated = await productPlatformClientOf(context).authz.evaluate({
    checks: [
      { resource: `${schemaTypes.gateway}:${context.caller.tenantId}`, permission: "admitted", subject },
      { resource: toolObject, permission: "available", subject },
      { resource: toolObject, permission: toolGrantRelation, subject },
      {
        resource: `${schemaTypes.server}:${tool.serverId}`,
        permission: serverGrantRelations.tools,
        subject,
      },
      { resource: toolObject, permission: "call", subject },
      { resource: toolObject, permission: "admit", subject },
    ],
    consistency: { kind: "full" },
  });
  if (!evaluated.isOk) return err(requestErrorOfStack(evaluated.error));
  const [admitted, available, toolGrant, serverGrant, call, admit] = evaluated.value;
  // PostgreSQL first, as on the call path: a tool whose pinned definition is not the listed one is withheld.
  const pinned = tool.status === "approved";
  // Observe mode admits without `tool#call` only while PostgreSQL says so too, as on the call path.
  const observed = server?.observed === true;
  return ok({
    status: 200,
    document: {
      data: {
        type: "tool-permission-checks",
        id: `${tool.id}:${subjectId}`,
        attributes: {
          subject: { type: subjectType, id: subjectId },
          allowed: pinned && (call === true || (observed && admit === true)),
          call: pinned && call === true,
          granted: toolGrant === true || serverGrant === true,
          available: pinned && available === true,
          admitted: admitted === true,
        },
        relationships: { tool: { data: { type: "tools", id: tool.id } } },
      },
    },
  });
}
