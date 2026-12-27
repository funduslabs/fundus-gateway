import type { IResult } from "@fundusstack/platform-sdk/core";
import {
  type IListPage,
  type IListQuery,
  pageRowsInMemory,
  readListPage,
  type IRequestError,
  type ISortField,
} from "@fundusstack/server-sdk/http";

/**
 * One page of a list whose rows are all in memory (the catalog templates,
 * the recommendations of a server, the would-be denials of a range), with
 * the cursor pagination of every other list (§ 8.9 (1)): in `defaultSort`,
 * the id last, `page[size]` rows after or before the cursor. The list has
 * no `sort` parameter. Values compare as text, so `valueOf` writes numbers
 * with a fixed width.
 *
 * @param input - The list query, all rows, the default sort and the text value of a row's field.
 * @returns The page with its rows and cursors, or the error of an invalid query.
 */
export function readInMemoryListPage<TRow>(input: {
  readonly query: IListQuery;
  readonly rows: readonly TRow[];
  readonly defaultSort: readonly ISortField[];
  readonly valueOf: (row: TRow, field: string) => string;
}): Promise<IResult<IListPage<TRow>, IRequestError>> {
  const { rows, valueOf } = input;
  return readListPage({
    query: input.query,
    sortable: [],
    defaultSort: input.defaultSort,
    timestampFields: [],
    readRows: async (request) => pageRowsInMemory({ rows, request, valueOf }),
    valueOf,
  });
}
