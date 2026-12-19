import { type IResult, ok } from "@fundusstack/core";
import type { RequestError } from "@fundusstack/server";
import type { z } from "zod";
import { withTenantTransaction } from "../../../shared/database/withTenantTransaction.ts";
import type { RequestContext } from "../../../shared/interfaces/RequestContext.ts";
import { findServer } from "../../servers/repositories/findServer.ts";
import { findTool } from "../../servers/repositories/findTool.ts";
import type { KillSwitchTarget } from "../interfaces/KillSwitchTarget.ts";
import type { killSwitchesCreateDocumentSchema } from "../schemas/killSwitchesCreateDocumentSchema.ts";

/**
 * What a trigger names: a server or a tool with its server, from the
 * tenant-filtered records, or a person; `undefined` for a server or tool
 * that is missing or of another tenant. A removal committed meanwhile is
 * caught by the kill switch's foreign keys.
 */
export async function resolveKillSwitchTarget(
  context: RequestContext,
  data: z.output<typeof killSwitchesCreateDocumentSchema>["data"],
): Promise<IResult<KillSwitchTarget | undefined, RequestError>> {
  const { person } = data.attributes;
  const { server, tool } = data.relationships ?? {};
  if (person !== undefined) return ok({ scope: "person", person });
  return withTenantTransaction(
    context,
    async (transaction): Promise<IResult<KillSwitchTarget | undefined, never>> => {
      if (tool !== undefined) {
        const row = await findTool(transaction, tool.data.id);
        return ok(row === undefined ? undefined : { scope: "tool", serverId: row.serverId, toolId: row.id });
      }
      if (server === undefined) return ok(undefined);
      const row = await findServer(transaction, { serverId: server.data.id });
      return ok(row === undefined ? undefined : { scope: "server", serverId: row.id });
    },
  );
}
