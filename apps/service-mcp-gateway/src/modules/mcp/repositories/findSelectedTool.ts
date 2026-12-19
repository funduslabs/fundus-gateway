import { and, eq } from "drizzle-orm";
import type { TenantTransaction } from "../../../shared/database/interfaces/TenantTransaction.ts";
import { stoppedCondition } from "../../killSwitches/repositories/stoppedCondition.ts";
import { serverCredentialOf } from "../../servers/mappers/serverCredentialOf.ts";
import { serversDefinitionCheck } from "../../servers/tables/serversDefinitionCheck.ts";
import { serversServer } from "../../servers/tables/serversServer.ts";
import { serversTool } from "../../servers/tables/serversTool.ts";
import { virtualServersTool } from "../../virtualServers/tables/virtualServersTool.ts";
import type { CallableTool } from "../interfaces/CallableTool.ts";

/**
 * The tool a virtual server of the transaction's tenant selects under an
 * exposed name, as `tools/call` resolves it through the stored mapping: the selection (`toolId`, and the server it was selected
 * from) and, while its tool is still stored, the tool with its pin, its
 * server's status, observe mode, URL, credential mode and configured credential and the time of the server's
 * last full listing, and whether a kill switch stops the tool or its server. `undefined` when the virtual server selects no tool of
 * that name.
 */
export async function findSelectedTool(
  transaction: TenantTransaction,
  input: { readonly virtualServerId: string; readonly exposedName: string },
): Promise<
  | {
      readonly selected: { readonly toolId: string; readonly serverId: string };
      readonly tool: CallableTool | undefined;
    }
  | undefined
> {
  const [row] = await transaction.database
    .select({
      selectedToolId: virtualServersTool.toolId,
      selectedServerId: virtualServersTool.serverId,
      toolId: serversTool.id,
      serverId: serversTool.serverId,
      name: serversTool.name,
      status: serversTool.status,
      approvedDefinition: serversTool.approvedDefinition,
      approvedDefinitionHash: serversTool.approvedDefinitionHash,
      approvedAt: serversTool.approvedAt,
      stopped: stoppedCondition({
        tenantId: serversTool.tenantId,
        serverId: serversTool.serverId,
        toolId: serversTool.id,
      }),
      serverStatus: serversServer.status,
      serverObserved: serversServer.observed,
      serverUrl: serversServer.url,
      credentialMode: serversServer.credentialMode,
      credentialReference: serversServer.credentialReference,
      credentialSecret: serversServer.credentialSecret,
      credentialInjection: serversServer.credentialInjection,
      credentialHeaderName: serversServer.credentialHeaderName,
      credentialUpdatedAt: serversServer.credentialUpdatedAt,
      checkedAt: serversDefinitionCheck.checkedAt,
    })
    .from(virtualServersTool)
    .leftJoin(
      serversTool,
      and(
        eq(serversTool.tenantId, virtualServersTool.tenantId),
        eq(serversTool.id, virtualServersTool.toolId),
      ),
    )
    .leftJoin(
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
    .where(
      and(
        eq(virtualServersTool.tenantId, transaction.tenantId),
        eq(virtualServersTool.virtualServerId, input.virtualServerId),
        eq(virtualServersTool.exposedName, input.exposedName),
      ),
    )
    .limit(1);
  if (row === undefined) return undefined;
  const {
    selectedToolId,
    selectedServerId,
    toolId,
    serverId,
    name,
    status,
    serverStatus,
    serverObserved,
    serverUrl,
    credentialMode,
  } = row;
  const stored =
    toolId !== null &&
    serverId !== null &&
    name !== null &&
    status !== null &&
    serverStatus !== null &&
    serverObserved !== null &&
    serverUrl !== null &&
    credentialMode !== null;
  return {
    selected: { toolId: selectedToolId, serverId: selectedServerId },
    tool: stored
      ? {
          toolId,
          serverId,
          name,
          status,
          approvedDefinition: row.approvedDefinition,
          approvedDefinitionHash: row.approvedDefinitionHash,
          approvedAt: row.approvedAt,
          stopped: row.stopped === true,
          serverStatus,
          serverObserved,
          serverUrl,
          credentialMode,
          credential: serverCredentialOf(row),
          credentialUpdatedAt: row.credentialUpdatedAt,
          checkedAt: row.checkedAt,
        }
      : undefined,
  };
}
