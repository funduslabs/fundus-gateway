import { err } from "@fundusstack/platform-sdk/core";
import { rejectedValueOf } from "../services/rejectedValueOf.ts";
import type { IListRowsRequest } from "@fundusstack/server-sdk/http";
import { asc, desc, sql, type SQL } from "drizzle-orm";
import type { ISortConditions } from "../interfaces/ISortConditions.ts";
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
  if (Number.isNaN(time) || new Date(time).toISOString() !== value || value?.startsWith("0000")) {
    return rejectedValueOf(
      err({ code: "invalid_request", detail: "The page cursor is not one the gateway made." }),
    );
  }
  return value;
}

/**
 * It runs in `readRows` of `readListPage`, which rejects on a failure, so
 * a cursor it cannot use is thrown through `rejectedValueOf`.
 *
 * The keyset condition (rows after the cursor) and the `ORDER BY` of a list
 * request of `readListPage` over the sort expressions of a table; cursor
 * values of `timestampFields` are compared as timestamps.
 *
 * @param request - The list request with its sort fields and, after the first page, its cursor.
 * @param columns - The sort expression of each sortable field.
 * @param timestampFields - The fields whose cursor values are timestamps.
 * @returns The keyset condition, undefined without a cursor, and the `ORDER BY` expressions.
 */
export function sortConditionsOf(
  request: IListRowsRequest,
  columns: Readonly<Record<string, SQL>>,
  timestampFields: readonly string[],
): ISortConditions {
  const sorted = request.sort.map((field) => {
    const column = columns[field.field];
    if (column !== undefined) return { ...field, column };
    return rejectedValueOf(
      err({
        code: "internal",
        detail: "The request could not be completed.",
        cause: new Error(`No sort expression for ${field.field}.`),
      }),
    );
  });
  const { cursor } = request;
  const after =
    cursor === undefined
      ? undefined
      : keysetCondition(
          sorted.map((field, index) => ({
            column: field.column,
            direction: field.direction,
            value: timestampFields.includes(field.field)
              ? sql`${timestampOf(cursor[index])}::timestamptz`
              : cursor[index],
          })),
        );
  const orderBy = sorted.map((field) => (field.direction === "ascending" ? asc : desc)(field.column));
  return { after, orderBy };
}
