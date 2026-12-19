import { and, eq } from "drizzle-orm";
import type { ITenantTransaction } from "../../../interfaces/ITenantTransaction.ts";
import { stoppedCondition } from "../../../repositories/stoppedCondition.ts";
import { serverCredentialOf } from "../../../services/serverCredentialOf.ts";
import { serversDefinitionCheck } from "../../../tables/serversDefinitionCheck.ts";
import { serversServer } from "../../../tables/serversServer.ts";
import { serversTool } from "../../../tables/serversTool.ts";
import { virtualServersTool } from "../../../tables/virtualServersTool.ts";
import type { ICallableTool } from "../interfaces/ICallableTool.ts";

/**
 * The tool a virtual server of the transaction's tenant selects under an
 * exposed name, as `tools/call` resolves it through the stored mapping: the selection (`toolId`, and the server it was selected
 * from) and, while its tool is still stored, the tool with its pin, its
 * server's status, observe mode, URL, credential mode and configured credential and the time of the server's
 * last full listing, and whether a kill switch stops the tool or its server. `undefined` when the virtual server selects no tool of
 * that name.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The virtual server's ID and the exposed name the call names.
 * @returns The selection and the stored tool (undefined once deleted), or undefined without a selection of the name.
 */
export async function findSelectedTool(
  transaction: ITenantTransaction,
  input: { readonly virtualServerId: string; readonly exposedName: string },
): Promise<
  | {
      readonly selected: { readonly toolId: string; readonly serverId: string };
      readonly tool: ICallableTool | undefined;
    }
  | undefined
> {
  const row = await selectedToolRow(transaction, input);
  if (row === undefined) return undefined;
  return {
    selected: { toolId: row.selectedToolId, serverId: row.selectedServerId },
    tool: callableToolOf(row),
  };
}

/**
 * The row of the tool a virtual server selects under an exposed name, with the stored tool, its server and its last
 * full listing, each null once deleted.
 *
 * @param transaction - The tenant transaction to read in.
 * @param input - The virtual server's ID and the exposed name the call names.
 * @returns The row, or undefined without a selection of the name.
 */
async function selectedToolRow(
  transaction: ITenantTransaction,
  input: { readonly virtualServerId: string; readonly exposedName: string },
) {
  const [row] = await transaction.database
    .select(selectedToolColumns())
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
  return row;
}

/** The columns of the selection, the stored tool, its server and its last full listing. */
function selectedToolColumns() {
  return {
    selectedToolId: virtualServersTool.toolId,
    selectedServerId: virtualServersTool.serverId,
    toolId: serversTool.id,
    serverId: serversTool.serverId,
    name: serversTool.name,
    status: serversTool.status,
    approvedDefinition: serversTool.approvedDefinition,
    approvedDefinitionHash: serversTool.approvedDefinitionHash,
    approvedAt: serversTool.approvedAt,
    isStopped: stoppedCondition({
      tenantId: serversTool.tenantId,
      serverId: serversTool.serverId,
      toolId: serversTool.id,
    }),
    serverStatus: serversServer.status,
    isServerObserved: serversServer.isObserved,
    serverUrl: serversServer.url,
    credentialMode: serversServer.credentialMode,
    credentialReference: serversServer.credentialReference,
    credentialSecret: serversServer.credentialSecret,
    credentialInjection: serversServer.credentialInjection,
    credentialHeaderName: serversServer.credentialHeaderName,
    credentialUpdatedAt: serversServer.credentialUpdatedAt,
    checkedAt: serversDefinitionCheck.checkedAt,
  };
}

/**
 * The stored tool of a selection row; undefined once the tool or its server is deleted.
 *
 * @param row - The row of the selection.
 * @returns The callable tool, or undefined.
 */
function callableToolOf(
  row: NonNullable<Awaited<ReturnType<typeof selectedToolRow>>>,
): ICallableTool | undefined {
  const { toolId, serverId, name, status, serverStatus, isServerObserved, serverUrl, credentialMode } = row;
  const stored =
    toolId !== null &&
    serverId !== null &&
    name !== null &&
    status !== null &&
    serverStatus !== null &&
    isServerObserved !== null &&
    serverUrl !== null &&
    credentialMode !== null;
  if (!stored) return undefined;
  return {
    toolId,
    serverId,
    name,
    status,
    approvedDefinition: row.approvedDefinition,
    approvedDefinitionHash: row.approvedDefinitionHash,
    approvedAt: row.approvedAt,
    isStopped: row.isStopped,
    serverStatus,
    isServerObserved,
    serverUrl,
    credentialMode,
    credential: serverCredentialOf(row),
    credentialUpdatedAt: row.credentialUpdatedAt,
    checkedAt: row.checkedAt,
  };
}
