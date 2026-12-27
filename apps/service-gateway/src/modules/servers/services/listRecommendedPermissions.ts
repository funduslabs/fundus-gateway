import { err, type IResult, ok } from "@fundusstack/platform-sdk/core";
import { OBJECT_PERMISSIONS } from "../../../constants/OBJECT_PERMISSIONS.ts";
import {
  type ICollectionDocument,
  createCollectionDocument,
  type IJsonApiResource,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { holdsObjectPermission } from "../../../services/holdsObjectPermission.ts";
import { notFoundError } from "../../../errors/notFoundError.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { publicUrlOf } from "../../../services/publicUrlOf.ts";
import { readInMemoryListPage } from "../../../services/readInMemoryListPage.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { findServer } from "../../../repositories/findServer.ts";
import { findServerTools } from "../../../repositories/findServerTools.ts";
import type { listRecommendedPermissionsQuerySchema } from "../schemas/listRecommendedPermissionsQuerySchema.ts";
import { recommendationsEtagOf } from "./recommendationsEtagOf.ts";
import { recommendationsOfServer } from "./recommendationsOfServer.ts";

/**
 * `listRecommendedPermissions`: the recommended permissions of the
 * server's template, resolved against its tools. Granting is
 * managing the server, so reading what to grant needs
 * `gateway/server#manage` (.docs/api.md rule 4); a server that is
 * missing, of another tenant or not manageable is `404`. A page of them
 * in the template's order; the `ETag` covers the server's version and all
 * resolved recommendations, on every page; applying them needs it as
 * `If-Match`.
 *
 * @param context - The request, with the caller whose permission on the server is checked.
 * @param input - The server's ID and the parsed query with the page size and cursor.
 * @returns The `200` result with a page of recommendations and the `ETag`, or the `404`, cursor or read error.
 */
export async function listRecommendedPermissions(
  context: IRequestContext,
  input: {
    readonly serverId: string;
    readonly query: z.output<typeof listRecommendedPermissionsQuerySchema>;
  },
): Promise<IResult<IOperationResult, IRequestError>> {
  const { serverId } = input;
  const manages = await holdsObjectPermission(context, OBJECT_PERMISSIONS.serverManage, serverId);
  if (!manages.isOk) return manages;
  if (!manages.value) return err(notFoundError("The server"));
  const resolved = await withTenantTransaction(context, async (transaction) => {
    const server = await findServer(transaction, { serverId });
    if (server === undefined) return err(notFoundError("The server"));
    const resources = recommendationsOfServer(
      context.templates,
      server,
      await findServerTools(transaction, serverId),
    );
    return ok({ resources, etag: recommendationsEtagOf(server, resources) });
  });
  if (!resolved.isOk) return resolved;
  const { resources, etag } = resolved.value;
  const page = await readInMemoryListPage({
    query: input.query,
    rows: resources.map((resource, position) => ({ resource, position })),
    defaultSort: [{ field: "position", direction: "ascending" }],
    valueOf: (row, field) => (field === "position" ? String(row.position).padStart(6, "0") : row.resource.id),
  });
  if (!page.isOk) return page;
  return ok({ status: 200, document: pageDocumentOf(context, page.value), headers: { ETag: etag } });
}

/**
 * The collection document of a page of recommendations.
 *
 * @param context - The request, whose URL the document links.
 * @param page - The page's rows and cursors.
 * @returns The collection document.
 */
function pageDocumentOf(
  context: IRequestContext,
  page: {
    readonly rows: readonly { readonly resource: IJsonApiResource }[];
    readonly nextCursor?: string;
    readonly previousCursor?: string;
  },
): ICollectionDocument {
  const { rows, nextCursor, previousCursor } = page;
  return createCollectionDocument({
    resources: rows.map((row) => row.resource),
    url: publicUrlOf(context.url),
    ...(nextCursor === undefined ? {} : { nextCursor }),
    ...(previousCursor === undefined ? {} : { previousCursor }),
  });
}
