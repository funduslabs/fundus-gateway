import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import type { IRequestError } from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { findTool } from "../../../repositories/findTool.ts";
import type { IKillSwitchTarget } from "../interfaces/IKillSwitchTarget.ts";
import type { killSwitchesCreateDocumentSchema } from "../schemas/killSwitchesCreateDocumentSchema.ts";

/**
 * What a trigger names: a server or a tool with its server, from the
 * tenant-filtered records, or a person; `undefined` for a server or tool
 * that is missing or of another tenant. A removal committed meanwhile is
 * caught by the kill switch's foreign keys.
 *
 * @param context - The request context, whose tenant the records are read in.
 * @param data - The request document's data: the person in its attributes, or the server or tool in its relationships.
 * @returns The target with its scope, or undefined for a missing server or tool.
 */
export async function resolveKillSwitchTarget(
  context: IRequestContext,
  data: z.output<typeof killSwitchesCreateDocumentSchema>["data"],
): Promise<IResult<IKillSwitchTarget | undefined, IRequestError>> {
  const { person } = data.attributes;
  const { server, tool } = data.relationships ?? {};
  if (person !== undefined) return ok({ scope: "person", person });
  return withTenantTransaction(
    context,
    async (transaction): Promise<IResult<IKillSwitchTarget | undefined, never>> => {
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
