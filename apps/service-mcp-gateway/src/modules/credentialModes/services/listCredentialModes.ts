import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import { PERMISSIONS } from "@fundusstack/mcp-gateway-contracts";
import {
  createCollectionDocument,
  type IOperationResult,
  type IRequestError,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import { CREDENTIAL_MODES } from "../../../constants/CREDENTIAL_MODES.ts";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { publicUrlOf } from "../../../services/publicUrlOf.ts";
import { readInMemoryListPage } from "../../../services/readInMemoryListPage.ts";
import { requireTenantPermission } from "../../../services/requireTenantPermission.ts";
import type { listCredentialModesQuerySchema } from "../schemas/listCredentialModesQuerySchema.ts";

/**
 * `listCredentialModes`: the credential modes a server can be registered
 * with, in the order of `CREDENTIAL_MODES`. Needs `mcp-gateway.manage_servers` (`403` without it).
 *
 * @param context - The request, with the caller whose permission is checked.
 * @param query - The parsed query with the page size and the cursor after or before which the page starts.
 * @returns The `200` result with a page of credential modes and its links, or the `403` or cursor error.
 */
export async function listCredentialModes(
  context: IRequestContext,
  query: z.output<typeof listCredentialModesQuerySchema>,
): Promise<IResult<IOperationResult, IRequestError>> {
  const permitted = await requireTenantPermission(context, PERMISSIONS.manageServers);
  if (!permitted.isOk) return permitted;
  const modes = CREDENTIAL_MODES.map((mode, position) => ({ mode, position }));
  const page = await readInMemoryListPage({
    query,
    rows: modes,
    defaultSort: [{ field: "position", direction: "ascending" }],
    valueOf: (row, field) => (field === "position" ? String(row.position).padStart(2, "0") : row.mode),
  });
  if (!page.isOk) return page;
  const { rows, nextCursor, previousCursor } = page.value;
  return ok({
    status: 200,
    document: createCollectionDocument({
      resources: rows.map((row) => ({ type: "credential-modes", id: row.mode, attributes: {} })),
      url: publicUrlOf(context.url),
      ...(nextCursor === undefined ? {} : { nextCursor }),
      ...(previousCursor === undefined ? {} : { previousCursor }),
    }),
  });
}
