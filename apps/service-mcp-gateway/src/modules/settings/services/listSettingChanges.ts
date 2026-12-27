import { type IResult, ok } from "@fundusstack/platform-sdk/core";
import {
  createCollectionDocument,
  type IOperationResult,
  type IRequestError,
  readListPage,
} from "@fundusstack/server-sdk/http";
import type { z } from "zod";
import type { IRequestContext } from "../../../interfaces/IRequestContext.ts";
import { withTenantTransaction } from "../../../repositories/withTenantTransaction.ts";
import { publicUrlOf } from "../../../services/publicUrlOf.ts";
import { listSettingChangeRows } from "../repositories/listSettingChangeRows.ts";
import type { listSettingChangesQuerySchema } from "../schemas/listSettingChangesQuerySchema.ts";
import { requireSettingsReader } from "./requireSettingsReader.ts";
import { settingChangeResourceOf } from "./settingChangeResourceOf.ts";
import { settingChangeSortValueOf } from "./settingChangeSortValueOf.ts";

/**
 * `listSettingChanges`: a page of the changes of the tenant's gateway
 * settings, each with who changed it, when, and the old and the new value;
 * by default newest first.
 *
 * @param context - The request, with the caller whose permissions are checked.
 * @param query - The parsed query: page size, cursor and sort.
 * @returns A `200` with the page of `setting-changes` resources, or the `400`, `403` or read error.
 */
export async function listSettingChanges(
  context: IRequestContext,
  query: z.output<typeof listSettingChangesQuerySchema>,
): Promise<IResult<IOperationResult, IRequestError>> {
  const readable = await requireSettingsReader(context);
  if (!readable.isOk) return readable;
  const page = await withTenantTransaction(context, (transaction) =>
    readListPage({
      query,
      sortable: ["changedAt"],
      defaultSort: [{ field: "changedAt", direction: "descending" }],
      timestampFields: ["changedAt"],
      readRows: (request) => listSettingChangeRows(transaction, request),
      valueOf: settingChangeSortValueOf,
    }),
  );
  if (!page.isOk) return page;
  const { rows, nextCursor, previousCursor } = page.value;
  return ok({
    status: 200,
    document: createCollectionDocument({
      resources: rows.map(settingChangeResourceOf),
      url: publicUrlOf(context.url),
      ...(nextCursor === undefined ? {} : { nextCursor }),
      ...(previousCursor === undefined ? {} : { previousCursor }),
    }),
  });
}
