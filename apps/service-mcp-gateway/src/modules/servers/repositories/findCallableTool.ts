import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import type { CallableTool } from "../interfaces/CallableTool.ts";
import { serversDefinitionCheck } from "../tables/serversDefinitionCheck.ts";
import { serversServer } from "../tables/serversServer.ts";
import { serversTool } from "../tables/serversTool.ts";

/**
 * A tool of the transaction's tenant by its id, with its pin, its server's
 * status, URL and credential mode and the time of the server's last full
 * listing, for the MCP endpoint's `tools/call`. `undefined` for an id that
 * is unknown, removed or of another tenant.
 */
export async function findCallableTool(
  transaction: TenantTransaction,
  toolId: string,
): Promise<CallableTool | undefined> {
  const [row] = await transaction.database
    .select({
      toolId: serversTool.id,
      serverId: serversTool.serverId,
      name: serversTool.name,
      status: serversTool.status,
      approvedDefinition: serversTool.approvedDefinition,
      approvedDefinitionHash: serversTool.approvedDefinitionHash,
      approvedAt: serversTool.approvedAt,
      serverStatus: serversServer.status,
      serverUrl: serversServer.url,
      credentialMode: serversServer.credentialMode,
      checkedAt: serversDefinitionCheck.checkedAt,
    })
    .from(serversTool)
    .innerJoin(
      serversServer,
      and(eq(serversServer.tenantId, serversTool.tenantId), eq(serversServer.id, serversTool.serverId)),
    )
    .leftJoin(
      serversDefinitionCheck,
      and(
        eq(serversDefinitionCheck.tenantId, serversTool.tenantId),
        eq(serversDefinitionCheck.serverId, serversTool.serverId),
      ),
    )
    .where(and(eq(serversTool.tenantId, transaction.tenantId), eq(serversTool.id, toolId)))
    .limit(1);
  return row;
}
