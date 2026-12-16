import {
  type ListPage,
  type ListQuery,
  pageRowsInMemory,
  readListPage,
  type SortField,
} from "@fundusstack/server";
import { orHttpError } from "../../http/orHttpError.ts";

/**
 * One page of a list whose rows are all in memory (the catalog templates,
 * the recommendations of a server, the would-be denials of a range), with
 * the cursor pagination of every other list (§ 8.9 (1)): in `defaultSort`,
 * the id last, `page[size]` rows after or before the cursor. The list has
 * no `sort` parameter. Values compare as text, so `valueOf` writes numbers
 * with a fixed width.
 */
export async function readInMemoryListPage<TRow>(input: {
  readonly query: ListQuery;
  readonly rows: readonly TRow[];
  readonly defaultSort: readonly SortField[];
  readonly valueOf: (row: TRow, field: string) => string;
}): Promise<ListPage<TRow>> {
  const { rows, valueOf } = input;
  const page = await readListPage({
    query: input.query,
    sortable: [],
    defaultSort: input.defaultSort,
    timestampFields: [],
    readRows: async (request) => pageRowsInMemory({ rows, request, valueOf }),
    valueOf,
  });
  return orHttpError(page);
}
