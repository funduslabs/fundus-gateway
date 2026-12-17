import type { z } from "zod";
import { withTenantTransactionThrowing } from "../../../shared/database/withTenantTransactionThrowing.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { findServer, findTool } from "../../servers/index.ts";
import type { KillSwitchTarget } from "../interfaces/KillSwitchTarget.ts";
import type { killSwitchesCreateDocumentSchema } from "../schemas/killSwitchesCreateDocumentSchema.ts";

/**
 * What a trigger names: a server or a tool with its server, from the
 * tenant-filtered records, or a person; `undefined` for a server or tool
 * that is missing or of another tenant. A removal committed meanwhile is
 * caught by the kill switch's foreign keys.
 */
export function resolveKillSwitchTarget(
  context: RequestContext,
  data: z.output<typeof killSwitchesCreateDocumentSchema>["data"],
): Promise<KillSwitchTarget | undefined> {
  const { person } = data.attributes;
  const { server, tool } = data.relationships ?? {};
  if (person !== undefined) return Promise.resolve({ scope: "person", person });
  return withTenantTransactionThrowing(
    context,
    async (transaction): Promise<KillSwitchTarget | undefined> => {
      if (tool !== undefined) {
        const row = await findTool(transaction, tool.data.id);
        return row === undefined ? undefined : { scope: "tool", serverId: row.serverId, toolId: row.id };
      }
      if (server === undefined) return undefined;
      const row = await findServer(transaction, { serverId: server.data.id });
      return row === undefined ? undefined : { scope: "server", serverId: row.id };
    },
  );
}
