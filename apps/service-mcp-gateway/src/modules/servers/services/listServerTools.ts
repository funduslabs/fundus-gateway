import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createCollectionDocument,
  type IOperationResult,
  readListPage,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { publicUrlOf } from "../../../services/publicUrlOf.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { toolResourceOf } from "./toolResourceOf.ts";
import { toolSortValueOf } from "./toolSortValueOf.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { listToolRows } from "../repositories/listToolRows.ts";
import type { listServerToolsQuerySchema } from "../schemas/listServerToolsQuerySchema.ts";
import { canReadServers } from "./canReadServers.ts";
import { permissionMissingError } from "../../../errors/permissionMissingError.ts";

/**
 * `listServerTools`: a page of the tools of one server as its last
 * discovery found them, by name. Like `getServer`: without a console
 * permission it is `403`; a server that is missing or of another tenant
 * is `404`.
 *
 * @param context - The request, with the caller whose permissions are checked.
 * @param input - The server's ID and the parsed query with the page size, sort and cursor.
 * @returns The `200` result with a page of tool resources, or the `403`, `404`, cursor or read error.
 */
export async function listServerTools(
  context: IRequestContext,
  input: { readonly serverId: string; readonly query: z.output<typeof listServerToolsQuerySchema> },
): Promise<IResult<IOperationResult, IRequestError>> {
  const readable = await canReadServers(context);
  if (!readable.isOk) return readable;
  if (!readable.value) {
    return err(
      permissionMissingError([
        PERMISSIONS.manageServers,
        PERMISSIONS.approveServers,
        PERMISSIONS.useKillSwitch,
      ]),
    );
  }
  const page = await withTenantTransaction(context, async (transaction) => {
    if ((await findServer(transaction, { serverId: input.serverId })) === undefined) {
      return err(notFoundError("The server"));
    }
    return readListPage({
      query: input.query,
      sortable: ["name"],
      defaultSort: [{ field: "name", direction: "ascending" }],
      timestampFields: [],
      readRows: (request) => listToolRows(transaction, { ...request, serverId: input.serverId }),
      valueOf: toolSortValueOf,
    });
  });
  if (!page.isOk) return page;
  const { rows, nextCursor, previousCursor } = page.value;
  return ok({
    status: 200,
    document: createCollectionDocument({
      resources: rows.map(toolResourceOf),
      url: publicUrlOf(context.url),
      ...(nextCursor === undefined ? {} : { nextCursor }),
      ...(previousCursor === undefined ? {} : { previousCursor }),
    }),
  });
}
