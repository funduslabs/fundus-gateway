import { FundusError } from "@fundusstack/core";
import type { ListRowsRequest } from "@fundusstack/server";
import { asc, desc, sql, type SQL } from "drizzle-orm";
import type { SortConditions } from "./interfaces/SortConditions.ts";
import { keysetCondition } from "./keysetCondition.ts";

/** A timestamp as cursors hold it: UTC with milliseconds and a four-digit year. */
const CURSOR_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/u;

/**
 * A timestamp of a cursor, as `readListPage` encodes it (ISO 8601 in UTC
 * with milliseconds), checked before PostgreSQL casts it: a value it cannot
 * cast (year 0) is a `400` for the cursor, not a failed query.
 */
function timestampOf(value: string | undefined): string {
  const time = value === undefined || !CURSOR_TIME.test(value) ? Number.NaN : Date.parse(value);
  if (Number.isNaN(time) || new Date(time).toISOString() !== value || value?.startsWith("0000") === true) {
    throw new FundusError("invalid_request", "The page cursor is not one the gateway made.", { status: 400 });
  }
  return value;
}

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
            value: timestampFields.includes(field.field)
              ? sql`${timestampOf(cursor[index])}::timestamptz`
              : cursor[index],
          })),
        );
  const orderBy = request.sort.map((field, index) =>
    (field.direction === "ascending" ? asc : desc)(expressions[index] as SQL),
  );
  return { after, orderBy };
}
