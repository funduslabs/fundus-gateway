import { schemaTypes } from "@funduslabs/mcp-gateway-contracts";
import type { OperationResult } from "@funduslabs/server";
import type { z } from "zod";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { productPlatformClientOf } from "../../../shared/clients/platform/productPlatformClientOf.ts";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { findTool } from "../../servers/index.ts";
import { serverGrantRelations, toolGrantRelation } from "../permissionConstants.ts";
import type { checkToolPermissionQuerySchema } from "../schemas/checkToolPermissionQuerySchema.ts";
import { canReadPermissions } from "./canReadPermissions.ts";

/**
 * `checkToolPermission`: whether a person or agent may call a tool now, and
 * if not, why: the same checks as a `tools/call` (ADR 0001 §3) and the grant
 * on their own, in one fully consistent evaluation, so a grant or
 * revocation shows on the next check. Needs `mcp_gateway.manage_servers`;
 * a tool that is missing, of another tenant or without it is `404`. The
 * gateway asks with its own credential, since the caller asks about
 * someone else of the tenant.
 */
export async function checkToolPermission(
  context: RequestContext,
  input: { readonly toolId: string; readonly query: z.output<typeof checkToolPermissionQuerySchema> },
): Promise<OperationResult> {
  if (!(await canReadPermissions(context))) throw notFoundError("The tool");
  const tool = await withTenantTransaction(context, (transaction) => findTool(transaction, input.toolId));
  if (tool === undefined) throw notFoundError("The tool");
  const { subjectType, subjectId } = input.query;
  const subject = `${subjectType}:${subjectId}`;
  const toolObject = `${schemaTypes.tool}:${tool.id}`;
  const [admitted, available, toolGrant, serverGrant, call, admit] = await productPlatformClientOf(
    context,
  ).authz.evaluate({
    checks: [
      { resource: `${schemaTypes.gateway}:${context.caller.tenantId}`, permission: "admitted", subject },
      { resource: toolObject, permission: "available", subject },
      { resource: toolObject, permission: toolGrantRelation, subject },
      { resource: `${schemaTypes.server}:${tool.serverId}`, permission: serverGrantRelations.tools, subject },
      { resource: toolObject, permission: "call", subject },
      { resource: toolObject, permission: "admit", subject },
    ],
    consistency: { kind: "full" },
  });
  return {
    status: 200,
    document: {
      data: {
        type: "tool-permission-checks",
        id: `${tool.id}:${subjectId}`,
        attributes: {
          subject: { type: subjectType, id: subjectId },
          allowed: admit === true,
          call: call === true,
          granted: toolGrant === true || serverGrant === true,
          available: available === true,
          admitted: admitted === true,
        },
        relationships: { tool: { data: { type: "tools", id: tool.id } } },
      },
    },
  };
}
