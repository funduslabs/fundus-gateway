import { permissions } from "@fundusstack/mcp-gateway-contracts";
import { schemaTypes } from "@fundusstack/mcp-gateway-authz";
import type { OperationResult } from "@fundusstack/server";
import type { z } from "zod";
import { notFoundError } from "../../../shared/access/notFoundError.ts";
import { productPlatformClientOf } from "../../../shared/clients/platform/productPlatformClientOf.ts";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { findServer, findTool } from "../../servers/index.ts";
import { serverGrantRelations, toolGrantRelation } from "../permissionConstants.ts";
import type { getToolPermissionCheckQuerySchema } from "../schemas/getToolPermissionCheckQuerySchema.ts";
import { canReadPermissions } from "./canReadPermissions.ts";
import { permissionMissingError } from "../../../shared/access/permissionMissingError.ts";
import { valueOf } from "../../../shared/results/valueOf.ts";
import { fundusErrorOf } from "../../../shared/results/fundusErrorOf.ts";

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
): Promise<OperationResult> {
  if (!(await canReadPermissions(context)))
    throw fundusErrorOf(permissionMissingError([permissions.manageServers]));
  const found = await withTenantTransactionThrowing(context, async (transaction) => {
    const tool = await findTool(transaction, input.toolId);
    if (tool === undefined) return undefined;
    return { tool, server: await findServer(transaction, { serverId: tool.serverId }) };
  });
  if (found === undefined) throw fundusErrorOf(notFoundError("The tool"));
  const { tool } = found;
  const { subjectType, subjectId } = input.query;
  const subject = `${subjectType}:${subjectId}`;
  const toolObject = `${schemaTypes.tool}:${tool.id}`;
  const [admitted, available, toolGrant, serverGrant, call, admit] = valueOf(
    await productPlatformClientOf(context).authz.evaluate({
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
    }),
  );
  // PostgreSQL first, as on the call path: a tool whose pinned definition is not the listed one is withheld.
  const pinned = tool.status === "approved";
  // Observe mode admits without `tool#call` only while PostgreSQL says so too, as on the call path.
  const observed = found.server?.observed === true;
  return {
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
  };
}
