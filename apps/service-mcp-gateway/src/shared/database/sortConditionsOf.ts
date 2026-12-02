import type { ListRowsRequest } from "@funduslabs/server";
import { asc, desc, sql, type SQL } from "drizzle-orm";
import type { SortConditions } from "./interfaces/SortConditions.ts";
import { keysetCondition } from "./keysetCondition.ts";

/**
 * The keyset condition (rows after the cursor) and the `ORDER BY` of a list
 * request of `readListPage` over the sort expressions of a table; cursor
 * values of `timestampFields` are compared as timestamps.
 */
export function sortConditionsOf(
  request: ListRowsRequest,
  columns: Readonly<Record<string, SQL>>,
  timestampFields: readonly string[],
): SortConditions {
  const expressions = request.sort.map((field) => {
    const column = columns[field.field];
    if (column === undefined) throw new Error(`No sort expression for ${field.field}.`);
    return column;
  });
  const { cursor } = request;
  const after =
    cursor === undefined
      ? undefined
      : keysetCondition(
          request.sort.map((field, index) => ({
            column: expressions[index] as SQL,
            direction: field.direction,
            value: timestampFields.includes(field.field) ? sql`${cursor[index]}::timestamptz` : cursor[index],
          })),
        );
  const orderBy = request.sort.map((field, index) =>
    (field.direction === "ascending" ? asc : desc)(expressions[index] as SQL),
  );
  return { after, orderBy };
}
